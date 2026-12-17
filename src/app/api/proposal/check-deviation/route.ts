import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { rfps, drafts, deviationAlerts, workspaces } from "@/db/schema";
import { recallMemories, isHindsightConfigured } from "@/lib/hindsight";
import { generateStructured, isGroqConfigured } from "@/lib/groq";
import type { ProposalSection } from "@/types/bidsight";

const checkSchema = z.object({
  rfpId: z.string(),
  sectionId: z.string(),
  editedContent: z.string(),
  resolveAlertId: z.string().optional(),
});

const liveDeviationSchema = z.object({
  alerts: z.array(
    z.object({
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
    const input = checkSchema.parse(body);

    const rfp = db.select().from(rfps).where(eq(rfps.id, input.rfpId)).get();
    if (!rfp) {
      return NextResponse.json({ ok: false, error: "RFP not found" }, { status: 404 });
    }

    const ws = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, rfp.workspaceId))
      .get();

    const draft = db
      .select()
      .from(drafts)
      .where(and(eq(drafts.rfpId, rfp.id), eq(drafts.mode, "hindsight")))
      .get();

    if (!draft || !ws) {
      return NextResponse.json(
        { ok: false, error: "Hindsight draft not found" },
        { status: 404 }
      );
    }

    // Update section content in SQLite
    const sections = JSON.parse(draft.sectionsJson) as ProposalSection[];
    const updatedSections = sections.map((s) =>
      s.section_id === input.sectionId
        ? { ...s, content_markdown: input.editedContent }
        : s
    );

    db.update(drafts)
      .set({
        sectionsJson: JSON.stringify(updatedSections),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(drafts.id, draft.id))
      .run();

    // If resolving a specific alert via 1-click fix, mark it resolved
    if (input.resolveAlertId) {
      db.update(deviationAlerts)
        .set({ resolved: true })
        .where(eq(deviationAlerts.id, input.resolveAlertId))
        .run();

      const remaining = db
        .select()
        .from(deviationAlerts)
        .where(eq(deviationAlerts.draftId, draft.id))
        .all();

      return NextResponse.json({
        ok: true,
        alerts: remaining.map((a) => ({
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
      });
    }

    // Otherwise run live Hindsight recall + deviation check on the edited section
    const recalled = isHindsightConfigured()
      ? await recallMemories(
          ws.memoryBankId,
          `${rfp.industry} ${input.sectionId} loss reason guardrail SLA pricing compliance`,
          { budget: "mid" }
        ).catch(() => [])
      : [];

    let newAlerts: Array<{
      id: string;
      section_id: string;
      severity: string;
      issue_title: string;
      explanation: string;
      historical_proof: string;
      suggested_fix: string;
      memory_type: string;
      resolved: boolean;
    }> = [];

    if (isGroqConfigured()) {
      const checkRes = await generateStructured({
        schema: liveDeviationSchema,
        model: "primary",
        system:
          "Audit this edited proposal section against Hindsight loss patterns. Return [] if no strategic risk is present.",
        prompt: `INDUSTRY: ${rfp.industry}
SECTION: ${input.sectionId}
EDITED CONTENT:\n${input.editedContent}

HINDSIGHT MEMORIES:\n${recalled.map((m) => `[${m.type}] ${m.text}`).join("\n")}`,
      });

      // Replace unresolved alerts for this section
      db.delete(deviationAlerts)
        .where(
          and(
            eq(deviationAlerts.draftId, draft.id),
            eq(deviationAlerts.sectionId, input.sectionId)
          )
        )
        .run();

      for (const a of checkRes.alerts) {
        const id = `alert-${crypto.randomUUID()}`;
        db.insert(deviationAlerts)
          .values({
            id,
            rfpId: rfp.id,
            draftId: draft.id,
            sectionId: input.sectionId,
            severity: a.severity,
            issueTitle: a.issue_title,
            explanation: a.explanation,
            historicalProof: a.historical_proof,
            suggestedFix: a.suggested_fix,
            memoryType: a.memory_type,
            resolved: false,
          })
          .run();
      }
    }

    const allAlerts = db
      .select()
      .from(deviationAlerts)
      .where(eq(deviationAlerts.draftId, draft.id))
      .all();

    newAlerts = allAlerts.map((a) => ({
      id: a.id,
      section_id: a.sectionId,
      severity: a.severity,
      issue_title: a.issueTitle,
      explanation: a.explanation,
      historical_proof: a.historicalProof,
      suggested_fix: a.suggestedFix,
      memory_type: a.memoryType,
      resolved: a.resolved,
    }));

    return NextResponse.json({ ok: true, alerts: newAlerts });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Deviation check failed",
      },
      { status: 400 }
    );
  }
}
