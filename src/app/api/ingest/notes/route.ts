import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateStructured, isGroqConfigured } from "@/lib/groq";
import {
  retainBatchMemories,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";
import { scanAndRedactPii } from "@/lib/pii";

const notesInputSchema = z.object({
  memoryBankId: z.string(),
  rawNotes: z.string().min(10),
  redactPii: z.boolean().default(true),
});

const extractedDebriefsSchema = z.object({
  items: z.array(
    z.object({
      dealTitle: z.string(),
      clientName: z.string(),
      industry: z.string(),
      dealValue: z.number(),
      outcome: z.enum(["WON", "LOST"]),
      competitor: z.string().nullable(),
      dealOwner: z.string(),
      leadEngineer: z.string(),
      primaryReasons: z.array(z.string()),
      summary: z.string(),
    })
  ),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = notesInputSchema.parse(body);
    const pii = scanAndRedactPii(parsed.rawNotes, parsed.redactPii);

    let extracted: z.infer<typeof extractedDebriefsSchema>["items"] = [];
    if (isGroqConfigured()) {
      const res = await generateStructured({
        schema: extractedDebriefsSchema,
        model: "primary",
        system:
          "Split messy Slack threads, emails, or call debriefs into discrete structured B2B deal outcomes including dealOwner and leadEngineer if mentioned (or 'Sales Lead' / 'Solutions Architect'). Only extract facts explicitly stated in the text.",
        prompt: pii.redactedText,
      });
      extracted = res.items;
    } else {
      extracted = [
        {
          dealTitle: "Imported Debrief Note",
          clientName: "Unspecified Client",
          industry: "Enterprise SaaS",
          dealValue: 100000,
          outcome: /won/i.test(pii.redactedText) ? "WON" : "LOST",
          competitor: null,
          dealOwner: "Sales Lead",
          leadEngineer: "Solutions Architect",
          primaryReasons: ["Debrief Note"],
          summary: pii.redactedText.slice(0, 300),
        },
      ];
    }

    const now = new Date().toISOString();

    let hindsightRetained = false;
    if (isHindsightConfigured() && extracted.length > 0) {
      await retainBatchMemories(
        parsed.memoryBankId,
        extracted.map((item) => ({
          content: `Deal "${item.dealTitle}" (${item.clientName}, ${item.industry}, $${item.dealValue.toLocaleString()}) owned by ${item.dealOwner} (${item.leadEngineer}) -> ${item.outcome}. ${
            item.competitor ? `Competitor: ${item.competitor}. ` : ""
          }Reasons: ${item.primaryReasons.join(", ")}. ${item.summary}`,
          timestamp: now,
          context: `Post-mortem debrief (${item.outcome})`,
          tags: [
            item.industry,
            item.outcome,
            item.dealOwner,
            ...(item.competitor ? [item.competitor] : []),
          ],
          metadata: {
            client: item.clientName,
            industry: item.industry,
            outcome: item.outcome,
            deal_owner: item.dealOwner,
          },
        })),
        { async: false }
      );
      hindsightRetained = true;

      const industries = Array.from(
        new Set(extracted.map((i) => i.industry))
      ).slice(0, 2);
      await ensureAndRefreshMentalModels(
        parsed.memoryBankId,
        industries.map((ind) => ({
          id: `playbook-${ind.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          name: `${ind} Deal Playbook`,
          sourceQuery: `Synthesize winning patterns and loss drivers in ${ind}.`,
          tags: [ind],
        }))
      ).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      count: extracted.length,
      piiRedactedCount: pii.findingsCount,
      hindsightRetained,
      items: extracted,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to parse notes",
      },
      { status: 400 }
    );
  }
}
