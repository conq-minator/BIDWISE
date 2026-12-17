import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { rfps, drafts, deviationAlerts, workspaces } from "@/db/schema";
import { generateProposalDocx } from "@/lib/export-docx";
import type { DeviationAlert, ProposalSection } from "@/types/bidsight";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  ensureDbSchema();
  const { id } = await context.params;
  const cleanClientMode = req.nextUrl.searchParams.get("clean") !== "false";
  const format = req.nextUrl.searchParams.get("format") || "docx";

  const rfp = db.select().from(rfps).where(eq(rfps.id, id)).get();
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
    .where(and(eq(drafts.rfpId, id), eq(drafts.mode, "hindsight")))
    .get();

  if (!draft) {
    return NextResponse.json(
      { ok: false, error: "No Hindsight draft generated yet for this RFP." },
      { status: 404 }
    );
  }

  const sections = JSON.parse(draft.sectionsJson) as ProposalSection[];
  const alerts = db
    .select()
    .from(deviationAlerts)
    .where(eq(deviationAlerts.draftId, draft.id))
    .all()
    .map((a) => ({
      id: a.id,
      section_id: a.sectionId,
      severity: a.severity as "HIGH" | "MEDIUM" | "LOW",
      issue_title: a.issueTitle,
      explanation: a.explanation,
      historical_proof: a.historicalProof,
      suggested_fix: a.suggestedFix,
      memory_type: a.memoryType as DeviationAlert["memory_type"],
      resolved: a.resolved,
    }));

  const safeSlug = rfp.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  if (format === "md") {
    const md = sections
      .map((s) => `## ${s.title}\n\n${s.content_markdown}`)
      .join("\n\n---\n\n");
    return new NextResponse(md, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeSlug}-proposal.md"`,
      },
    });
  }

  const buffer = await generateProposalDocx({
    title: rfp.title,
    clientName: rfp.clientName,
    industry: rfp.industry,
    dealValue: rfp.dealValue,
    companyName: ws?.name || "BidSight Enterprise",
    sections,
    alerts,
    cleanClientMode,
  });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${safeSlug}-proposal-${
        cleanClientMode ? "client" : "internal"
      }.docx"`,
    },
  });
}
