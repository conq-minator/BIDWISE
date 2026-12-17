import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseUploadedFile } from "@/lib/parsers";
import { scanAndRedactPii, computeFreshnessTier } from "@/lib/pii";
import { generateStructured, isGroqConfigured } from "@/lib/groq";

const classificationSchema = z.object({
  clientName: z.string(),
  industry: z.string(),
  docType: z.enum([
    "Winning Proposal",
    "Losing Proposal",
    "Case Study",
    "Battlecard",
  ]),
  effectiveDate: z.string(),
  summary: z.string(),
});

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const redactPii = formData.get("redactPii") !== "false";

    if (!files || files.length === 0) {
      return NextResponse.json(
        { ok: false, error: "No files uploaded." },
        { status: 400 }
      );
    }

    const previews = [];

    for (const file of files) {
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const extractedList = await parseUploadedFile(file.name, buffer);

      for (const doc of extractedList) {
        const piiResult = scanAndRedactPii(doc.text, redactPii);
        const todayIso = new Date().toISOString().slice(0, 10);

        let meta = {
          clientName: "Unknown Client",
          industry: "Enterprise SaaS",
          docType: "Winning Proposal" as
            | "Winning Proposal"
            | "Losing Proposal"
            | "Case Study"
            | "Battlecard",
          effectiveDate: todayIso,
          summary: piiResult.redactedText.slice(0, 220),
        };

        if (!doc.isScannedPdf && piiResult.redactedText.length > 50 && isGroqConfigured()) {
          try {
            meta = await generateStructured({
              schema: classificationSchema,
              model: "fast",
              system:
                "Extract metadata from this historical B2B proposal/document. If date is unknown, return today's date in YYYY-MM-DD.",
              prompt: `Filename: ${doc.filename}\nExcerpt:\n${piiResult.redactedText.slice(
                0,
                2200
              )}`,
            });
          } catch {
            // Keep heuristic defaults if classification fails
          }
        }

        previews.push({
          id: `preview-${crypto.randomUUID()}`,
          filename: doc.filename,
          isScannedPdf: doc.isScannedPdf,
          pageCount: doc.pageCount ?? null,
          error: doc.error ?? null,
          piiFindingsCount: piiResult.findingsCount,
          piiCategories: piiResult.categories,
          clientName: meta.clientName,
          industry: meta.industry,
          docType: meta.docType,
          effectiveDate: meta.effectiveDate,
          freshnessTier: computeFreshnessTier(meta.effectiveDate),
          summary: meta.summary,
          text: piiResult.redactedText,
        });
      }
    }

    return NextResponse.json({ ok: true, previews });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to preview files",
      },
      { status: 500 }
    );
  }
}
