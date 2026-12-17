import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  retainBatchMemories,
  reflectOnBank,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";
import type { DealRecord } from "@/types/bidsight";

const commitCrmSchema = z.object({
  workspaceId: z.string(),
  memoryBankId: z.string(),
  mapping: z.object({
    dealTitle: z.string().nullable(),
    clientName: z.string().nullable(),
    industry: z.string().nullable(),
    dealValue: z.string().nullable(),
    outcome: z.string().nullable(),
    winningCompetitor: z.string().nullable(),
    primaryReasons: z.string().nullable(),
    dealOwner: z.string().nullable().optional(),
    leadEngineer: z.string().nullable().optional(),
    closedAt: z.string().nullable(),
  }),
  rows: z.array(z.record(z.string(), z.string())),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = commitCrmSchema.parse(body);

    const m = parsed.mapping;
    const deals: DealRecord[] = [];
    const retainItems: Array<{
      content: string;
      timestamp: string;
      context: string;
      tags: string[];
      metadata: Record<string, string>;
    }> = [];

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
      const outcome: "WON" | "LOST" = /won/i.test(rawOutcome) ? "WON" : "LOST";
      const competitor =
        (m.winningCompetitor && row[m.winningCompetitor]?.trim()) || null;
      const dealOwner =
        (m.dealOwner && row[m.dealOwner]?.trim()) || "Unassigned Rep";
      const leadEngineer =
        (m.leadEngineer && row[m.leadEngineer]?.trim()) || "Solutions Engineering";
      const reasonsRaw =
        (m.primaryReasons && row[m.primaryReasons]) || "CRM Export";
      const reasons = reasonsRaw
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const rawDate = m.closedAt ? row[m.closedAt] : "";
      const parsedDate =
        rawDate && !Number.isNaN(Date.parse(rawDate))
          ? new Date(rawDate).toISOString()
          : new Date().toISOString();

      const summary = `${dealTitle} for ${clientName} (${industry}, $${numericVal.toLocaleString()}) owned by ${dealOwner} (${leadEngineer}) closed as ${outcome}.${
        competitor ? ` Competitor: ${competitor}.` : ""
      } Reasons: ${reasons.join(", ")}.`;

      deals.push({
        id: `crm-${crypto.randomUUID()}`,
        workspaceId: parsed.workspaceId,
        dealTitle,
        clientName,
        clientDomain: null,
        industry,
        dealValue: numericVal,
        outcome,
        winningCompetitor: competitor,
        primaryReasons: reasons,
        pricingModel: "CRM Import",
        summary,
        dealOwner,
        leadEngineer,
        source: "CRM CSV Import",
        closedAt: parsedDate,
        isSeed: false,
      });

      retainItems.push({
        content: summary,
        timestamp: parsedDate,
        context: `CRM Deal Outcome (${industry} - ${outcome})`,
        tags: [
          industry,
          outcome,
          dealOwner,
          ...(competitor ? [competitor] : []),
        ],
        metadata: {
          client: clientName,
          industry,
          outcome,
          deal_owner: dealOwner,
          lead_engineer: leadEngineer,
          deal_value: String(numericVal),
          competitor: competitor || "none",
        },
      });
    }

    let playbookPreview: string | null = null;
    let hindsightRetained = false;
    let hindsightError: string | null = null;
    if (isHindsightConfigured() && retainItems.length > 0) {
      try {
        await retainBatchMemories(parsed.memoryBankId, retainItems, {
          async: false,
        });
        hindsightRetained = true;

        const industries = Array.from(new Set(deals.map((d) => d.industry))).slice(
          0,
          2
        );
        await ensureAndRefreshMentalModels(
          parsed.memoryBankId,
          industries.map((ind) => ({
            id: `playbook-${ind.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            name: `${ind} Deal Playbook`,
            sourceQuery: `Synthesize winning patterns, pricing structures, Deal Owner strengths, and loss drivers in ${ind}.`,
            tags: [ind],
          }))
        );

        const reflection = await reflectOnBank(
          parsed.memoryBankId,
          "Synthesize key win/loss patterns and Deal Owner strengths from these imported CRM deals.",
          { budget: "low" }
        ).catch(() => null);
        playbookPreview = reflection?.text || null;
      } catch (err) {
        hindsightError =
          err instanceof Error ? err.message : "Hindsight CRM retain failed";
      }
    }

    return NextResponse.json({
      ok: true,
      importedCount: deals.length,
      deals,
      hindsightRetained,
      hindsightError,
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
