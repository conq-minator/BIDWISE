import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, rfps, drafts, deviationAlerts } from "@/db/schema";
import {
  recallMemories,
  reflectOnBank,
  searchKnowledgeBank,
  isHindsightConfigured,
} from "@/lib/hindsight";
import { generateStructured, isGroqConfigured } from "@/lib/groq";
import type { RecalledMemoryItem } from "@/types/bidsight";

const generateInputSchema = z.object({
  rfpId: z.string(),
  mode: z.enum(["hindsight", "stateless"]).default("hindsight"),
  forceRegenerate: z.boolean().optional(),
});

const proposalOutputSchema = z.object({
  sections: z.array(
    z.object({
      section_id: z.string(),
      title: z.string(),
      content_markdown: z.string(),
      citations: z.array(
        z.object({
          source_doc: z.string(),
          excerpt: z.string(),
          relevance_score: z.number(),
        })
      ),
      applied_memories: z.array(
        z.object({
          text: z.string(),
          memory_type: z.string(),
          score: z.number(),
        })
      ),
    })
  ),
});

const deviationAuditSchema = z.object({
  alerts: z.array(
    z.object({
      section_id: z.string(),
      severity: z.enum(["HIGH", "MEDIUM", "LOW"]),
      issue_title: z.string(),
      explanation: z.string(),
      historical_proof: z.string(),
      suggested_fix: z.string(),
      memory_type: z.enum([
        "observation",
        "experience",
        "mental_model",
        "world_fact",
      ]),
    })
  ),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const input = generateInputSchema.parse(body);

    const rfp = db
      .select()
      .from(rfps)
      .where(eq(rfps.id, input.rfpId))
      .get();

    if (!rfp) {
      return NextResponse.json(
        { ok: false, error: "RFP not found" },
        { status: 404 }
      );
    }

    const ws = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, rfp.workspaceId))
      .get();

    if (!ws) {
      return NextResponse.json(
        { ok: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Return cached draft unless forceRegenerate is requested
    if (!input.forceRegenerate) {
      const existingDraft = db
        .select()
        .from(drafts)
        .where(and(eq(drafts.rfpId, rfp.id), eq(drafts.mode, input.mode)))
        .get();

      if (existingDraft) {
        const alerts = db
          .select()
          .from(deviationAlerts)
          .where(eq(deviationAlerts.draftId, existingDraft.id))
          .all();

        return NextResponse.json({
          ok: true,
          draftId: existingDraft.id,
          mode: existingDraft.mode,
          sections: JSON.parse(existingDraft.sectionsJson),
          recalledMemories: JSON.parse(existingDraft.recalledMemoriesJson),
          trace: JSON.parse(existingDraft.traceJson),
          alerts: alerts.map((a) => ({
            id: a.id,
            section_id: a.sectionId,
            severity: a.severity,
            issue_title: a.issueTitle,
            explanation: a.explanation,
            historical_proof: a.historicalProof,
            suggested_fix: a.suggestedFix,
            memory_type: a.memoryType,
            resolved: a.resolved,
          })),
          cached: true,
        });
      }
    }

    if (!isGroqConfigured()) {
      return NextResponse.json(
        { ok: false, error: "GROQ_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const trace: string[] = [];

    if (input.mode === "stateless") {
      trace.push("Memory Disabled — Running generic zero-shot baseline (qwen/qwen3-32b)");

      const statelessResult = await generateStructured({
        schema: proposalOutputSchema,
        model: "fast",
        system: `You are a generic AI RFP writer with NO access to past deals, win/loss history, competitor battlecards, or approved proposal documents.
Write a standard, generic 4-section B2B proposal (Executive Summary, Technical Architecture, Commercial & Pricing, Delivery Timeline).
Accept the RFP's requested commercial structure at face value (e.g. if it asks for a single fixed-fee quote, quote a rigid upfront fixed fee).
Leave citations and applied_memories as empty arrays [].`,
        prompt: `Client: ${rfp.clientName} (${rfp.industry}, $${rfp.dealValue.toLocaleString()})
RFP Title: ${rfp.title}
RFP Text:
${rfp.rawText.slice(0, 4500)}`,
      });

      const now = new Date().toISOString();
      const draftId = `draft-${crypto.randomUUID()}`;

      // Remove prior stateless draft for this RFP if regenerating
      db.delete(drafts)
        .where(and(eq(drafts.rfpId, rfp.id), eq(drafts.mode, "stateless")))
        .run();

      db.insert(drafts)
        .values({
          id: draftId,
          rfpId: rfp.id,
          workspaceId: ws.id,
          mode: "stateless",
          sectionsJson: JSON.stringify(statelessResult.sections),
          recalledMemoriesJson: JSON.stringify([]),
          traceJson: JSON.stringify(trace),
          createdAt: now,
          updatedAt: now,
        })
        .run();

      return NextResponse.json({
        ok: true,
        draftId,
        mode: "stateless",
        sections: statelessResult.sections,
        recalledMemories: [],
        trace,
        alerts: [],
      });
    }

    // --- HINDSIGHT MEMORY MODE ---
    let recalledMemories: RecalledMemoryItem[] = [];
    let kbPassages: Array<{
      source_doc: string;
      excerpt: string;
      relevance_score: number;
      freshness_tier?: string;
    }> = [];
    let reflectPlaybook = "";

    if (isHindsightConfigured()) {
      const [mems, kb, reflectRes] = await Promise.all([
        recallMemories(
          ws.memoryBankId,
          `${rfp.industry} ${rfp.clientName} ${rfp.knownCompetitor || ""} winning proposal pricing compliance SLA POC`,
          { budget: "high" }
        ).catch(() => []),
        searchKnowledgeBank(
          ws.knowledgeBankId,
          `${rfp.industry} ${rfp.title} architecture SLA compliance pricing`,
          6
        ).catch(() => []),
        reflectOnBank(
          ws.memoryBankId,
          `What exact strategies, pricing structures, SLA guarantees, compliance placements, and competitor counters must be included in a ${rfp.industry} proposal for ${rfp.clientName}${
            rfp.knownCompetitor ? ` competing against ${rfp.knownCompetitor}` : ""
          }?`,
          { budget: "mid" }
        ).catch(() => null),
      ]);

      recalledMemories = mems.slice(0, 12);
      kbPassages = kb;
      reflectPlaybook = reflectRes?.text || "";

      trace.push(`Recalled ${recalledMemories.length} Hindsight experiences & observations`);
      trace.push(`Verified ${kbPassages.length} passages from Knowledge Bank (${ws.knowledgeBankId})`);
    }

    const proposalRes = await generateStructured({
      schema: proposalOutputSchema,
      model: "primary",
      system: `You are BidSight, an enterprise Proposal Architect for ${ws.name} (Voice: ${ws.proposalVoice}).
Draft a 4-section tailored proposal (section_ids: "exec-summary", "technical-arch", "commercial-pricing", "delivery-timeline").
STRICT RULES:
1. Ground claims in the Knowledge Bank Passages and cite their exact source_doc in each section's citations array.
2. Apply the Hindsight Memories & Reflect Playbook directly (e.g., if FinTech history favors a 2-Week Paid Discovery + Phased Milestone over rigid fixed-fee, explicitly propose it; if competing against a rival like Vanguard Systems, proactively counter with a 14-day zero-risk POC and 99.95% SLA credits; if HealthTech, put HIPAA BAA & encryption in the Executive Summary).
3. Record which Hindsight memories shaped each section in applied_memories.`,
      prompt: `RFP: ${rfp.title}
Client: ${rfp.clientName} (${rfp.industry}, $${rfp.dealValue.toLocaleString()})
Known Competitor: ${rfp.knownCompetitor || "None"}

PARSED REQUIREMENTS:
${rfp.parsedRequirementsJson}

KNOWLEDGE BANK PASSAGES (Authoritative Source Docs):
${kbPassages.map((p, i) => `${i + 1}. [${p.source_doc}] ${p.excerpt}`).join("\n\n") || "None"}

HINDSIGHT RECALLED MEMORIES:
${recalledMemories.map((m, i) => `${i + 1}. [${m.type}] ${m.text}`).join("\n") || "None"}

HINDSIGHT REFLECT PLAYBOOK:
${reflectPlaybook || "None"}`,
    });

    // Run Strategic Deviation Audit
    const auditRes = await generateStructured({
      schema: deviationAuditSchema,
      model: "primary",
      system: `You are BidSight's Winning Blueprint Deviation Auditor.
Compare the generated proposal sections AND the incoming RFP constraints against Hindsight's historical loss patterns.
Flag 2 to 4 concrete strategic deviations or risks (e.g., if the RFP requested a single fixed-fee quote that historically caused FinTech losses, or if a section could be tightened against a competitor's 30-day sandbox pilot, or if compliance proof needs stronger upfront placement).
Each alert MUST cite exact historical_proof from the recalled memories and provide a ready-to-insert suggested_fix paragraph.`,
      prompt: `RFP TEXT:\n${rfp.rawText.slice(0, 2500)}

GENERATED SECTIONS:\n${JSON.stringify(
        proposalRes.sections.map((s) => ({
          section_id: s.section_id,
          title: s.title,
          excerpt: s.content_markdown.slice(0, 700),
        })),
        null,
        2
      )}

HINDSIGHT MEMORIES:\n${recalledMemories.map((m) => `[${m.type}] ${m.text}`).join("\n")}`,
    });

    trace.push(`Audited ${auditRes.alerts.length} strategic deviations against winning patterns`);

    const now = new Date().toISOString();
    const draftId = `draft-${crypto.randomUUID()}`;

    db.delete(drafts)
      .where(and(eq(drafts.rfpId, rfp.id), eq(drafts.mode, "hindsight")))
      .run();

    db.insert(drafts)
      .values({
        id: draftId,
        rfpId: rfp.id,
        workspaceId: ws.id,
        mode: "hindsight",
        sectionsJson: JSON.stringify(proposalRes.sections),
        recalledMemoriesJson: JSON.stringify(recalledMemories),
        traceJson: JSON.stringify(trace),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const storedAlerts = auditRes.alerts.map((a) => {
      const id = `alert-${crypto.randomUUID()}`;
      db.insert(deviationAlerts)
        .values({
          id,
          rfpId: rfp.id,
          draftId,
          sectionId: a.section_id,
          severity: a.severity,
          issueTitle: a.issue_title,
          explanation: a.explanation,
          historicalProof: a.historical_proof,
          suggestedFix: a.suggested_fix,
          memoryType: a.memory_type,
          resolved: false,
        })
        .run();
      return { ...a, id, resolved: false };
    });

    return NextResponse.json({
      ok: true,
      draftId,
      mode: "hindsight",
      sections: proposalRes.sections,
      recalledMemories,
      trace,
      alerts: storedAlerts,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Proposal generation failed",
      },
      { status: 400 }
    );
  }
}
