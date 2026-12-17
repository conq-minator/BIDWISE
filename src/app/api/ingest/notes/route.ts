import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, deals, debriefs } from "@/db/schema";
import { generateStructured, isGroqConfigured } from "@/lib/groq";
import { retainBatchMemories, isHindsightConfigured } from "@/lib/hindsight";
import { scanAndRedactPii } from "@/lib/pii";

const notesInputSchema = z.object({
  workspaceId: z.string(),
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
      primaryReasons: z.array(z.string()),
      summary: z.string(),
    })
  ),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const parsed = notesInputSchema.parse(body);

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

    const pii = scanAndRedactPii(parsed.rawNotes, parsed.redactPii);

    let extracted: z.infer<typeof extractedDebriefsSchema>["items"] = [];
    if (isGroqConfigured()) {
      const res = await generateStructured({
        schema: extractedDebriefsSchema,
        model: "primary",
        system:
          "Split messy Slack threads, emails, or call debriefs into discrete structured B2B deal outcomes. Only extract facts explicitly stated in the text.",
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
          primaryReasons: ["Debrief Note"],
          summary: pii.redactedText.slice(0, 300),
        },
      ];
    }

    const now = new Date().toISOString();
    for (const item of extracted) {
      db.insert(deals)
        .values({
          id: `note-deal-${crypto.randomUUID()}`,
          workspaceId: ws.id,
          dealTitle: item.dealTitle,
          clientName: item.clientName,
          clientDomain: null,
          industry: item.industry,
          dealValue: item.dealValue,
          outcome: item.outcome,
          winningCompetitor: item.competitor,
          primaryReasons: JSON.stringify(item.primaryReasons),
          pricingModel: "Debrief Note",
          summary: item.summary,
          closedAt: now,
          isSeed: false,
        })
        .run();

      db.insert(debriefs)
        .values({
          id: `debrief-${crypto.randomUUID()}`,
          workspaceId: ws.id,
          dealTitle: item.dealTitle,
          clientName: item.clientName,
          industry: item.industry,
          dealValue: item.dealValue,
          outcome: item.outcome,
          competitor: item.competitor,
          notes: item.summary,
          hindsightMemoryId: null,
          createdAt: now,
        })
        .run();
    }

    if (isHindsightConfigured() && extracted.length > 0) {
      await retainBatchMemories(
        ws.memoryBankId,
        extracted.map((item) => ({
          content: `Deal "${item.dealTitle}" (${item.clientName}, ${item.industry}, $${item.dealValue.toLocaleString()}) -> ${item.outcome}. ${
            item.competitor ? `Competitor: ${item.competitor}. ` : ""
          }Reasons: ${item.primaryReasons.join(", ")}. ${item.summary}`,
          timestamp: now,
          context: `Post-mortem debrief (${item.outcome})`,
          tags: [
            item.industry,
            item.outcome,
            ...(item.competitor ? [item.competitor] : []),
          ],
          metadata: {
            client: item.clientName,
            industry: item.industry,
            outcome: item.outcome,
          },
        })),
        { async: true }
      ).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      count: extracted.length,
      piiRedactedCount: pii.findingsCount,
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
