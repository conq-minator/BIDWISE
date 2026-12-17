import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, deals, debriefs } from "@/db/schema";
import {
  retainDealMemory,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";

const webhookPayloadSchema = z.object({
  workspaceId: z.string().optional(),
  dealTitle: z.string(),
  clientName: z.string(),
  industry: z.string().default("Enterprise SaaS"),
  dealValue: z.number().default(100000),
  outcome: z.enum(["WON", "LOST"]),
  competitor: z.string().nullable().optional(),
  notes: z.string(),
  closedAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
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

    const ws = parsed.workspaceId
      ? db
          .select()
          .from(workspaces)
          .where(eq(workspaces.id, parsed.workspaceId))
          .get()
      : db
          .select()
          .from(workspaces)
          .where(eq(workspaces.webhookSecret, secret))
          .get();

    if (!ws || ws.webhookSecret !== secret) {
      return NextResponse.json(
        { ok: false, error: "Invalid workspace or webhook secret" },
        { status: 403 }
      );
    }

    const closedAt = parsed.closedAt || new Date().toISOString();
    const dealId = `wh-deal-${crypto.randomUUID()}`;

    db.insert(deals)
      .values({
        id: dealId,
        workspaceId: ws.id,
        dealTitle: parsed.dealTitle,
        clientName: parsed.clientName,
        clientDomain: null,
        industry: parsed.industry,
        dealValue: parsed.dealValue,
        outcome: parsed.outcome,
        winningCompetitor: parsed.competitor ?? null,
        primaryReasons: JSON.stringify([
          parsed.outcome === "WON" ? "CRM Closed-Won" : "CRM Closed-Lost",
        ]),
        pricingModel: "Webhook Event",
        summary: parsed.notes,
        closedAt,
        isSeed: false,
      })
      .run();

    db.insert(debriefs)
      .values({
        id: `wh-debrief-${crypto.randomUUID()}`,
        workspaceId: ws.id,
        dealTitle: parsed.dealTitle,
        clientName: parsed.clientName,
        industry: parsed.industry,
        dealValue: parsed.dealValue,
        outcome: parsed.outcome,
        competitor: parsed.competitor ?? null,
        notes: parsed.notes,
        hindsightMemoryId: null,
        createdAt: closedAt,
      })
      .run();

    let hindsightRetained = false;
    if (isHindsightConfigured()) {
      await retainDealMemory(ws.memoryBankId, {
        content: `CRM Webhook Event: Deal "${parsed.dealTitle}" with ${parsed.clientName} (${parsed.industry}, $${parsed.dealValue.toLocaleString()}) closed as ${parsed.outcome}.${
          parsed.competitor ? ` Competitor: ${parsed.competitor}.` : ""
        } Debrief: ${parsed.notes}`,
        timestamp: closedAt,
        context: `Live CRM Closed-${parsed.outcome} Webhook`,
        tags: [
          parsed.industry,
          parsed.outcome,
          ...(parsed.competitor ? [parsed.competitor] : []),
        ],
        metadata: {
          source: "crm_webhook",
          client: parsed.clientName,
          industry: parsed.industry,
          outcome: parsed.outcome,
        },
        async: false,
      });

      await ensureAndRefreshMentalModels(ws.memoryBankId, [
        {
          id: `playbook-${parsed.industry.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: `${parsed.industry} Deal Playbook`,
          sourceQuery: `Synthesize winning patterns and loss drivers for ${parsed.industry} proposals.`,
          tags: [parsed.industry],
        },
      ]);
      hindsightRetained = true;
    }

    return NextResponse.json({
      ok: true,
      dealId,
      workspaceId: ws.id,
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
