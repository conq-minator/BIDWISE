import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq, desc } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, deals, debriefs } from "@/db/schema";
import { DEMO_WORKSPACE_ID } from "@/lib/seed-data";
import {
  retainDealMemory,
  reflectOnBank,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";

const debriefInputSchema = z.object({
  workspaceId: z.string().default(DEMO_WORKSPACE_ID),
  dealTitle: z.string().min(2),
  clientName: z.string().min(2),
  industry: z.string().min(2),
  dealValue: z.number().positive(),
  outcome: z.enum(["WON", "LOST"]),
  competitor: z.string().optional().nullable(),
  notes: z.string().min(10),
});

export async function GET(req: NextRequest) {
  ensureDbSchema();
  const workspaceId =
    req.nextUrl.searchParams.get("workspaceId") || DEMO_WORKSPACE_ID;

  const dealList = db
    .select()
    .from(deals)
    .where(eq(deals.workspaceId, workspaceId))
    .orderBy(desc(deals.closedAt))
    .all();

  const debriefList = db
    .select()
    .from(debriefs)
    .where(eq(debriefs.workspaceId, workspaceId))
    .orderBy(desc(debriefs.createdAt))
    .all();

  return NextResponse.json({
    ok: true,
    deals: dealList.map((d) => ({
      ...d,
      primaryReasons: (() => {
        try {
          return JSON.parse(d.primaryReasons);
        } catch {
          return [];
        }
      })(),
    })),
    debriefs: debriefList,
  });
}

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const input = debriefInputSchema.parse(body);

    const ws = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, input.workspaceId))
      .get();

    if (!ws) {
      return NextResponse.json(
        { ok: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    const now = new Date().toISOString();
    const dealId = `deal-live-${crypto.randomUUID()}`;
    const debriefId = `debrief-live-${crypto.randomUUID()}`;

    const memoryText = `Deal "${input.dealTitle}" with ${input.clientName} (${input.industry}, $${input.dealValue.toLocaleString()}) ended as ${input.outcome}.${
      input.competitor ? ` Competitor: ${input.competitor}.` : ""
    } Post-deal debrief: ${input.notes}`;

    let retainOperationId: string | null = null;
    let updatedReflection: string | null = null;

    if (isHindsightConfigured()) {
      // Step 1: Retain Experience into Hindsight Memory Bank
      const retainRes = await retainDealMemory(ws.memoryBankId, {
        content: memoryText,
        timestamp: now,
        context: `Live Post-Deal Outcome (${input.industry} - ${input.outcome})`,
        tags: [
          input.industry,
          input.outcome,
          ...(input.competitor ? [input.competitor] : []),
        ],
        metadata: {
          client: input.clientName,
          industry: input.industry,
          outcome: input.outcome,
          deal_value: String(input.dealValue),
          competitor: input.competitor || "none",
        },
        async: false,
      });
      retainOperationId = retainRes.operation_id || `op-${Date.now()}`;

      // Step 2 & 3: Consolidate / Refresh Mental Models & Reflect
      const slug = input.industry.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await ensureAndRefreshMentalModels(ws.memoryBankId, [
        {
          id: `playbook-${slug}`,
          name: `${input.industry} Deal Playbook`,
          sourceQuery: `What are the latest winning patterns, compliance requirements, and competitor counters in ${input.industry}?`,
          tags: [input.industry],
        },
      ]);

      const reflectRes = await reflectOnBank(
        ws.memoryBankId,
        `Given the newly logged ${input.outcome} deal for ${input.clientName} (${input.industry}): "${input.notes}", what updated rule should BidSight enforce on the next ${input.industry} proposal?`,
        { budget: "low" }
      ).catch(() => null);

      updatedReflection = reflectRes?.text || null;
    }

    db.insert(deals)
      .values({
        id: dealId,
        workspaceId: ws.id,
        dealTitle: input.dealTitle,
        clientName: input.clientName,
        clientDomain: null,
        industry: input.industry,
        dealValue: input.dealValue,
        outcome: input.outcome,
        winningCompetitor: input.competitor ?? null,
        primaryReasons: JSON.stringify([
          input.outcome === "WON" ? "Logged Win Debrief" : "Logged Loss Debrief",
        ]),
        pricingModel: "Live Debrief",
        summary: input.notes,
        closedAt: now,
        isSeed: false,
      })
      .run();

    db.insert(debriefs)
      .values({
        id: debriefId,
        workspaceId: ws.id,
        dealTitle: input.dealTitle,
        clientName: input.clientName,
        industry: input.industry,
        dealValue: input.dealValue,
        outcome: input.outcome,
        competitor: input.competitor ?? null,
        notes: input.notes,
        hindsightMemoryId: retainOperationId,
        createdAt: now,
      })
      .run();

    return NextResponse.json({
      ok: true,
      dealId,
      debriefId,
      pipeline: {
        retainedExperience: true,
        updatedObservations: isHindsightConfigured(),
        refreshedMentalModels: isHindsightConfigured(),
      },
      storedMemoryText: memoryText,
      retainOperationId,
      updatedReflection,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to log debrief",
      },
      { status: 400 }
    );
  }
}
