import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseTabularFile } from "@/lib/parsers";
import { generateStructured, isGroqConfigured } from "@/lib/groq";

const mappingSchema = z.object({
  dealTitle: z.string().nullable(),
  clientName: z.string().nullable(),
  industry: z.string().nullable(),
  dealValue: z.string().nullable(),
  outcome: z.string().nullable(),
  winningCompetitor: z.string().nullable(),
  primaryReasons: z.string().nullable(),
  dealOwner: z.string().nullable(),
  leadEngineer: z.string().nullable(),
  closedAt: z.string().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json(
        { ok: false, error: "No CSV/XLSX file uploaded." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { headers, rows } = await parseTabularFile(file.name, buffer);

    if (headers.length === 0 || rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Spreadsheet has no headers or rows." },
        { status: 400 }
      );
    }

    let mapping: z.infer<typeof mappingSchema> = {
      dealTitle:
        headers.find((h) => /title|opp|deal|product|name/i.test(h)) || headers[0],
      clientName:
        headers.find((h) => /account|client|company|org/i.test(h)) || null,
      industry:
        headers.find((h) => /industry|sector|vertical/i.test(h)) || null,
      dealValue:
        headers.find((h) => /amount|value|arr|price|revenue/i.test(h)) || null,
      outcome:
        headers.find((h) => /stage|outcome|status|won|lost/i.test(h)) || null,
      winningCompetitor:
        headers.find((h) => /competitor|rival/i.test(h)) || null,
      primaryReasons:
        headers.find((h) => /reason|loss|note|feedback/i.test(h)) || null,
      dealOwner:
        headers.find((h) => /agent|owner|rep|sales/i.test(h)) || null,
      leadEngineer:
        headers.find((h) => /engineer|architect|sa|se/i.test(h)) || null,
      closedAt:
        headers.find((h) => /close|date|created/i.test(h)) || null,
    };

    if (isGroqConfigured()) {
      try {
        mapping = await generateStructured({
          schema: mappingSchema,
          model: "fast",
          system:
            "You map arbitrary CRM export column headers to BidSight's deal schema (including dealOwner for sales_agent/owner and leadEngineer for solutions architect). Return the exact header string from the provided headers array, or null if no column matches.",
          prompt: `Headers: ${JSON.stringify(headers)}\nSample rows (first 3):\n${JSON.stringify(
            rows.slice(0, 3),
            null,
            2
          )}`,
        });
      } catch {
        // Keep heuristic mapping on LLM error
      }
    }

    return NextResponse.json({
      ok: true,
      filename: file.name,
      headers,
      totalRows: rows.length,
      sampleRows: rows.slice(0, 5),
      rows,
      mapping,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to parse CRM file",
      },
      { status: 500 }
    );
  }
}
