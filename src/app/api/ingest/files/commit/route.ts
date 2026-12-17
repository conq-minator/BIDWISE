import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, ingestedDocs } from "@/db/schema";
import {
  ingestDocumentToKnowledgeBank,
  retainBatchMemories,
  isHindsightConfigured,
} from "@/lib/hindsight";
import { computeFreshnessTier } from "@/lib/pii";

const commitSchema = z.object({
  workspaceId: z.string(),
  items: z.array(
    z.object({
      filename: z.string(),
      clientName: z.string(),
      industry: z.string(),
      docType: z.string(),
      effectiveDate: z.string(),
      piiRedacted: z.boolean().default(true),
      summary: z.string(),
      text: z.string(),
      isScannedPdf: z.boolean().optional(),
    })
  ),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const parsed = commitSchema.parse(body);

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

    let readyCount = 0;
    let pendingCount = 0;
    let failedCount = 0;

    const validItems = parsed.items.filter(
      (i) => !i.isScannedPdf && i.text.trim().length > 0
    );

    for (const item of validItems) {
      const freshnessTier = computeFreshnessTier(item.effectiveDate);
      let status: "ready" | "pending" | "failed" = "ready";

      if (isHindsightConfigured()) {
        try {
          const kbRes = await ingestDocumentToKnowledgeBank(
            ws.knowledgeBankId,
            {
              filename: item.filename,
              text: item.text,
              tags: [item.industry, item.docType],
              metadata: {
                client: item.clientName,
                industry: item.industry,
                doc_type: item.docType,
                effective_date: item.effectiveDate,
                freshness_tier: freshnessTier,
              },
            }
          );
          status = kbRes.status;
          if (status === "ready") readyCount++;
          else if (status === "pending") pendingCount++;
          else failedCount++;
        } catch {
          status = "failed";
          failedCount++;
        }
      } else {
        readyCount++;
      }

      db.insert(ingestedDocs)
        .values({
          id: `doc-${crypto.randomUUID()}`,
          workspaceId: ws.id,
          filename: item.filename,
          clientName: item.clientName,
          industry: item.industry,
          docType: item.docType,
          effectiveDate: item.effectiveDate,
          freshnessTier,
          piiRedacted: item.piiRedacted,
          status,
          createdAt: new Date().toISOString(),
        })
        .run();
    }

    if (isHindsightConfigured() && validItems.length > 0) {
      await retainBatchMemories(
        ws.memoryBankId,
        validItems.map((item) => ({
          content: `[${item.docType}] ${item.filename} for ${item.clientName} (${item.industry}, dated ${item.effectiveDate}): ${item.summary}`,
          timestamp: new Date(item.effectiveDate).toISOString(),
          context: `Historical ${item.docType} ingested during onboarding`,
          tags: [item.industry, item.docType],
          metadata: {
            filename: item.filename,
            client: item.clientName,
            industry: item.industry,
            freshness_tier: computeFreshnessTier(item.effectiveDate),
          },
        })),
        { documentId: `onboarding-batch-${Date.now()}`, async: true }
      ).catch(() => null);
    }

    return NextResponse.json({
      ok: true,
      ready_count: readyCount,
      pending_count: pendingCount,
      failed_count: failedCount,
      skipped_scanned: parsed.items.length - validItems.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to commit files",
      },
      { status: 400 }
    );
  }
}
