import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  recallMemories,
  reflectOnBank,
  searchKnowledgeBank,
  isHindsightConfigured,
} from "@/lib/hindsight";
import { generateStructured, isGroqConfigured } from "@/lib/groq";
import type { RecalledMemoryItem } from "@/types/bidsight";

const generateInputSchema = z.object({
  mode: z.enum(["hindsight", "stateless"]).default("hindsight"),
  rfp: z.object({
    id: z.string(),
    title: z.string(),
    clientName: z.string(),
    industry: z.string(),
    dealValue: z.number(),
    knownCompetitor: z.string().nullable().optional(),
    rawText: z.string(),
    parsedRequirements: z.array(z.any()).optional(),
  }),
  workspace: z.object({
    id: z.string(),
    name: z.string(),
    proposalVoice: z.string().default("Executive Consultative"),
    memoryBankId: z.string(),
    knowledgeBankId: z.string(),
  }),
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
  try {
    const body = await req.json();
    const { mode, rfp, workspace } = generateInputSchema.parse(body);

    if (!isGroqConfigured()) {
      return NextResponse.json(
        { ok: false, error: "GROQ_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const trace: string[] = [];
    const now = new Date().toISOString();

    if (mode === "stateless") {
      trace.push(
        "Memory Disabled — Running generic zero-shot baseline (openai/gpt-oss-20b)"
      );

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

      return NextResponse.json({
        ok: true,
        draft: {
          id: `${rfp.id}_stateless`,
          rfpId: rfp.id,
          workspaceId: workspace.id,
          mode: "stateless",
          sections: statelessResult.sections,
          recalledMemories: [],
          trace,
          alerts: [],
          createdAt: now,
          updatedAt: now,
        },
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
          workspace.memoryBankId,
          `${rfp.industry} ${rfp.clientName} ${rfp.knownCompetitor || ""} winning proposal pricing compliance SLA POC`,
          { budget: "high" }
        ).catch(() => []),
        searchKnowledgeBank(
          workspace.knowledgeBankId,
          `${rfp.industry} ${rfp.title} architecture SLA compliance pricing`,
          6
        ).catch(() => []),
        reflectOnBank(
          workspace.memoryBankId,
          `What exact strategies, pricing structures, SLA guarantees, compliance placements, and competitor counters must be included in a ${rfp.industry} proposal for ${rfp.clientName}${
            rfp.knownCompetitor ? ` competing against ${rfp.knownCompetitor}` : ""
          }?`,
          { budget: "mid" }
        ).catch(() => null),
      ]);

      recalledMemories = mems.slice(0, 12);
      kbPassages = kb;
      reflectPlaybook = reflectRes?.text || "";

      trace.push(
        `Recalled ${recalledMemories.length} Hindsight experiences & observations`
      );
      trace.push(
        `Verified ${kbPassages.length} passages from Knowledge Bank (${workspace.knowledgeBankId})`
      );
    }

    const proposalRes = await generateStructured({
      schema: proposalOutputSchema,
      model: "primary",
      system: `You are BidSight, an enterprise Proposal Architect for ${workspace.name} (Voice: ${workspace.proposalVoice}).
Draft a 4-section tailored proposal (section_ids: "exec-summary", "technical-arch", "commercial-pricing", "delivery-timeline").
STRICT RULES:
1. Ground claims in the Knowledge Bank Passages and cite their exact source_doc in each section's citations array.
2. Apply the Hindsight Memories & Reflect Playbook directly (e.g., if FinTech history favors a 2-Week Paid Discovery + Phased Milestone over rigid fixed-fee, explicitly propose it; if competing against a rival like Vanguard Systems, proactively counter with a 14-day zero-risk POC and 99.95% SLA credits; if HealthTech, put HIPAA BAA & encryption in the Executive Summary).
3. Record which Hindsight memories shaped each section in applied_memories.`,
      prompt: `RFP: ${rfp.title}
Client: ${rfp.clientName} (${rfp.industry}, $${rfp.dealValue.toLocaleString()})
Known Competitor: ${rfp.knownCompetitor || "None"}

PARSED REQUIREMENTS:
${JSON.stringify(rfp.parsedRequirements || [])}

KNOWLEDGE BANK PASSAGES (Authoritative Source Docs):
${kbPassages.map((p, i) => `${i + 1}. [${p.source_doc}] ${p.excerpt}`).join("\n\n") || "None"}

HINDSIGHT RECALLED MEMORIES:
${recalledMemories.map((m, i) => `${i + 1}. [${m.type}] ${m.text}`).join("\n") || "None"}

HINDSIGHT REFLECT PLAYBOOK:
${reflectPlaybook || "None"}`,
    });

    const auditRes = await generateStructured({
      schema: deviationAuditSchema,
      model: "primary",
      system: `You are BidSight's Winning Blueprint Deviation Auditor.
Compare the generated proposal sections AND the incoming RFP constraints against Hindsight's historical loss patterns.
Flag 2 to 4 concrete strategic deviations or risks. Each alert MUST cite exact historical_proof from the recalled memories and provide a ready-to-insert suggested_fix paragraph.`,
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

    trace.push(
      `Audited ${auditRes.alerts.length} strategic deviations against winning patterns`
    );

    const alerts = auditRes.alerts.map((a) => ({
      ...a,
      id: `alert-${crypto.randomUUID()}`,
      resolved: false,
    }));

    return NextResponse.json({
      ok: true,
      draft: {
        id: `${rfp.id}_hindsight`,
        rfpId: rfp.id,
        workspaceId: workspace.id,
        mode: "hindsight",
        sections: proposalRes.sections,
        recalledMemories,
        trace,
        alerts,
        createdAt: now,
        updatedAt: now,
      },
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
