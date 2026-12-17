import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, deals } from "@/db/schema";
import {
  retainBatchMemories,
  reflectOnBank,
  isHindsightConfigured,
} from "@/lib/hindsight";

const commitCrmSchema = z.object({
  workspaceId: z.string(),
  mapping: z.object({
    dealTitle: z.string().nullable(),
    clientName: z.string().nullable(),
    industry: z.string().nullable(),
    dealValue: z.string().nullable(),
    outcome: z.string().nullable(),
    winningCompetitor: z.string().nullable(),
    primaryReasons: z.string().nullable(),
    closedAt: z.string().nullable(),
  }),
  rows: z.array(z.record(z.string(), z.string())),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const parsed = commitCrmSchema.parse(body);

    const ws = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, parsed.workspaceId))
      .get();

    if (!ws) {
      return NextResponse.json(
        { ok: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    const m = parsed.mapping;
    const retainItems: Array<{
      content: string;
      timestamp: string;
      context: string;
      tags: string[];
      metadata: Record<string, string>;
    }> = [];

    let importedCount = 0;

    for (const row of parsed.rows) {
      const dealTitle =
        (m.dealTitle && row[m.dealTitle]) || "Imported CRM Opportunity";
      const clientName =
        (m.clientName && row[m.clientName]) || "CRM Account";
      const industry =
        (m.industry && row[m.industry]) || "Enterprise SaaS";
      const rawVal = m.dealValue ? row[m.dealValue] : "0";
      const numericVal =
        Number(String(rawVal || "0").replace(/[^0-9.-]/g, "")) || 0;
      const rawOutcome = (m.outcome && row[m.outcome]) || "LOST";
      const outcome = /won/i.test(rawOutcome) ? "WON" : "LOST";
      const competitor =
        (m.winningCompetitor && row[m.winningCompetitor]?.trim()) || null;
      const reasonsRaw =
        (m.primaryReasons && row[m.primaryReasons]) || "CRM Export";
      const reasons = reasonsRaw
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const rawDate = m.closedAt ? row[m.closedAt] : "";
      const parsedDate = rawDate && !Number.isNaN(Date.parse(rawDate))
        ? new Date(rawDate).toISOString()
        : new Date().toISOString();

      const summary = `${dealTitle} for ${clientName} (${industry}, $${numericVal.toLocaleString()}) closed as ${outcome}.${
        competitor ? ` Competitor: ${competitor}.` : ""
      } Reasons: ${reasons.join(", ")}.`;

      db.insert(deals)
        .values({
          id: `crm-${crypto.randomUUID()}`,
          workspaceId: ws.id,
          dealTitle,
          clientName,
          clientDomain: null,
          industry,
          dealValue: numericVal,
          outcome,
          winningCompetitor: competitor,
          primaryReasons: JSON.stringify(reasons),
          pricingModel: "CRM Import",
          summary,
          closedAt: parsedDate,
          isSeed: false,
        })
        .run();

      retainItems.push({
        content: summary,
        timestamp: parsedDate,
        context: `CRM Deal Outcome (${industry} - ${outcome})`,
        tags: [industry, outcome, ...(competitor ? [competitor] : [])],
        metadata: {
          client: clientName,
          industry,
          outcome,
          deal_value: String(numericVal),
          competitor: competitor || "none",
        },
      });
      importedCount++;
    }

    let playbookPreview: string | null = null;
    if (isHindsightConfigured() && retainItems.length > 0) {
      await retainBatchMemories(ws.memoryBankId, retainItems, {
        documentId: `crm-import-${Date.now()}`,
        async: true,
      }).catch(() => null);

      const reflection = await reflectOnBank(
        ws.memoryBankId,
        "Synthesize key win/loss patterns from these imported CRM deals.",
        { budget: "low" }
      ).catch(() => null);
      playbookPreview = reflection?.text || null;
    }

    return NextResponse.json({
      ok: true,
      importedCount,
      playbookPreview,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "CRM import failed",
      },
      { status: 400 }
    );
  }
}
