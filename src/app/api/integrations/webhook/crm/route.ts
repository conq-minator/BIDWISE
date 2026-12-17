import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  retainDealMemory,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";

const webhookPayloadSchema = z.object({
  workspaceId: z.string().optional(),
  memoryBankId: z.string().optional(),
  expectedSecret: z.string().optional(),
  dealTitle: z.string(),
  clientName: z.string(),
  industry: z.string().default("Enterprise SaaS"),
  dealValue: z.number().default(100000),
  outcome: z.enum(["WON", "LOST"]),
  competitor: z.string().nullable().optional(),
  dealOwner: z.string().default("Darcel Schlecht"),
  leadEngineer: z.string().default("Priya Nair (Principal SA)"),
  notes: z.string(),
  closedAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const secret = req.headers.get("x-bidsight-secret");
    if (!secret) {
      return NextResponse.json(
        { ok: false, error: "Missing x-bidsight-secret header" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = webhookPayloadSchema.parse(body);

    const serverSecret =
      process.env.BIDSIGHT_WEBHOOK_SECRET || "dev-webhook-secret-change-me";
    if (
      secret !== serverSecret &&
      (!parsed.expectedSecret || secret !== parsed.expectedSecret)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid webhook secret" },
        { status: 403 }
      );
    }

    const closedAt = parsed.closedAt || new Date().toISOString();
    const memoryBankId =
      parsed.memoryBankId ||
      process.env.HINDSIGHT_MEMORY_BANK_ID ||
      "bidsight-deal-memory";
    const dealId = `wh-deal-${crypto.randomUUID()}`;

    let hindsightRetained = false;
    if (isHindsightConfigured()) {
      await retainDealMemory(memoryBankId, {
        content: `CRM Webhook Event: Deal "${parsed.dealTitle}" with ${parsed.clientName} (${parsed.industry}, $${parsed.dealValue.toLocaleString()}) owned by ${parsed.dealOwner} (${parsed.leadEngineer}) closed as ${parsed.outcome}.${
          parsed.competitor ? ` Competitor: ${parsed.competitor}.` : ""
        } Debrief: ${parsed.notes}`,
        timestamp: closedAt,
        context: `Live CRM Closed-${parsed.outcome} Webhook`,
        tags: [
          parsed.industry,
          parsed.outcome,
          parsed.dealOwner,
          ...(parsed.competitor ? [parsed.competitor] : []),
        ],
        metadata: {
          source: "crm_webhook",
          client: parsed.clientName,
          industry: parsed.industry,
          outcome: parsed.outcome,
          deal_owner: parsed.dealOwner,
        },
        async: false,
      });

      await ensureAndRefreshMentalModels(memoryBankId, [
        {
          id: `playbook-${parsed.industry
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")}`,
          name: `${parsed.industry} Deal Playbook`,
          sourceQuery: `Synthesize winning patterns and loss drivers for ${parsed.industry} proposals.`,
          tags: [parsed.industry],
        },
      ]);
      hindsightRetained = true;
    }

    return NextResponse.json({
      ok: true,
      deal: {
        id: dealId,
        workspaceId: parsed.workspaceId || "org-bah-2026",
        dealTitle: parsed.dealTitle,
        clientName: parsed.clientName,
        clientDomain: null,
        industry: parsed.industry,
        dealValue: parsed.dealValue,
        outcome: parsed.outcome,
        winningCompetitor: parsed.competitor ?? null,
        primaryReasons: [
          parsed.outcome === "WON" ? "CRM Closed-Won" : "CRM Closed-Lost",
        ],
        pricingModel: "Webhook Event",
        summary: parsed.notes,
        dealOwner: parsed.dealOwner,
        leadEngineer: parsed.leadEngineer,
        source: "CRM Webhook",
        closedAt,
        isSeed: false,
      },
      hindsightRetained,
      receivedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Webhook processing failed",
      },
      { status: 400 }
    );
  }
}
