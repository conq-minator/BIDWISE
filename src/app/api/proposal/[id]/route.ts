import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { rfps, drafts, deviationAlerts } from "@/db/schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureDbSchema();
  const { id } = await context.params;

  const rfp = db.select().from(rfps).where(eq(rfps.id, id)).get();
  if (!rfp) {
    return NextResponse.json(
      { ok: false, error: "RFP not found" },
      { status: 404 }
    );
  }

  const allDrafts = db
    .select()
    .from(drafts)
    .where(eq(drafts.rfpId, id))
    .all();

  const hindsightDraft = allDrafts.find((d) => d.mode === "hindsight") || null;
  const statelessDraft = allDrafts.find((d) => d.mode === "stateless") || null;

  const alerts = hindsightDraft
    ? db
        .select()
        .from(deviationAlerts)
        .where(eq(deviationAlerts.draftId, hindsightDraft.id))
        .all()
        .map((a) => ({
          id: a.id,
          section_id: a.sectionId,
          severity: a.severity,
          issue_title: a.issueTitle,
          explanation: a.explanation,
          historical_proof: a.historicalProof,
          suggested_fix: a.suggestedFix,
          memory_type: a.memoryType,
          resolved: a.resolved,
        }))
    : [];

  return NextResponse.json({
    ok: true,
    rfp: {
      ...rfp,
      parsedRequirements: JSON.parse(rfp.parsedRequirementsJson),
      matchScore: JSON.parse(rfp.matchScoreJson),
    },
    hindsightDraft: hindsightDraft
      ? {
          id: hindsightDraft.id,
          sections: JSON.parse(hindsightDraft.sectionsJson),
          recalledMemories: JSON.parse(hindsightDraft.recalledMemoriesJson),
          trace: JSON.parse(hindsightDraft.traceJson),
          alerts,
        }
      : null,
    statelessDraft: statelessDraft
      ? {
          id: statelessDraft.id,
          sections: JSON.parse(statelessDraft.sectionsJson),
          recalledMemories: [],
          trace: JSON.parse(statelessDraft.traceJson),
          alerts: [],
        }
      : null,
  });
}
