import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  retainDealMemory,
  reflectOnBank,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";

const debriefInputSchema = z.object({
  memoryBankId: z.string(),
  dealTitle: z.string().min(2),
  clientName: z.string().min(2),
  industry: z.string().min(2),
  dealValue: z.number().positive(),
  outcome: z.enum(["WON", "LOST"]),
  competitor: z.string().optional().nullable(),
  dealOwner: z.string().min(2).default("Darcel Schlecht"),
  leadEngineer: z.string().default("Priya Nair (Principal SA)"),
  notes: z.string().min(10),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = debriefInputSchema.parse(body);
    const now = new Date().toISOString();

    const memoryText = `Deal "${input.dealTitle}" with ${input.clientName} (${input.industry}, $${input.dealValue.toLocaleString()}) led by Deal Owner ${input.dealOwner} and Solutions Architect ${input.leadEngineer} ended as ${input.outcome}.${
      input.competitor ? ` Competitor: ${input.competitor}.` : ""
    } Post-deal debrief: ${input.notes}`;

    let retainOperationId: string | null = null;
    let updatedReflection: string | null = null;

    if (isHindsightConfigured()) {
      const retainRes = await retainDealMemory(input.memoryBankId, {
        content: memoryText,
        timestamp: now,
        context: `Live Post-Deal Outcome (${input.industry} - ${input.outcome})`,
        tags: [
          input.industry,
          input.outcome,
          input.dealOwner,
          ...(input.competitor ? [input.competitor] : []),
        ],
        metadata: {
          client: input.clientName,
          industry: input.industry,
          outcome: input.outcome,
          deal_owner: input.dealOwner,
          lead_engineer: input.leadEngineer,
          deal_value: String(input.dealValue),
          competitor: input.competitor || "none",
        },
        async: false,
      });
      retainOperationId = retainRes.operation_id || `op-${Date.now()}`;

      const slug = input.industry.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await ensureAndRefreshMentalModels(input.memoryBankId, [
        {
          id: `playbook-${slug}`,
          name: `${input.industry} Deal Playbook`,
          sourceQuery: `What are the latest winning patterns, compliance requirements, top-performing Deal Owners, and competitor counters in ${input.industry}?`,
          tags: [input.industry],
        },
      ]);

      const reflectRes = await reflectOnBank(
        input.memoryBankId,
        `Given the newly logged ${input.outcome} deal for ${input.clientName} (${input.industry}) led by ${input.dealOwner}: "${input.notes}", what updated rule should BidSight enforce on the next ${input.industry} proposal?`,
        { budget: "low" }
      ).catch(() => null);

      updatedReflection = reflectRes?.text || null;
    }

    return NextResponse.json({
      ok: true,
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
