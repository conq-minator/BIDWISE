import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  ingestDocumentToKnowledgeBank,
  retainBatchMemories,
  isHindsightConfigured,
} from "@/lib/hindsight";
import { computeFreshnessTier } from "@/lib/pii";
import type { DealRecord, IngestedDocRecord } from "@/types/bidsight";

const commitSchema = z.object({
  workspaceId: z.string(),
  memoryBankId: z.string(),
  knowledgeBankId: z.string(),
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
  try {
    const body = await req.json();
    const parsed = commitSchema.parse(body);

    let readyCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    const docs: IngestedDocRecord[] = [];
    const derivedDeals: DealRecord[] = [];

    const validItems = parsed.items.filter(
      (i) => !i.isScannedPdf && i.text.trim().length > 0
    );

    for (const item of validItems) {
      const freshnessTier = computeFreshnessTier(item.effectiveDate);
      let status: "ready" | "pending" | "failed" = "ready";

      if (isHindsightConfigured()) {
        try {
          const kbRes = await ingestDocumentToKnowledgeBank(
            parsed.knowledgeBankId,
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

      docs.push({
        id: `doc-${crypto.randomUUID()}`,
        workspaceId: parsed.workspaceId,
        filename: item.filename,
        clientName: item.clientName,
        industry: item.industry,
        docType: item.docType,
        effectiveDate: item.effectiveDate,
        freshnessTier,
        piiRedacted: item.piiRedacted,
        status,
        createdAt: new Date().toISOString(),
      });

      if (/proposal/i.test(item.docType)) {
        const outcome: "WON" | "LOST" = /losing|lost/i.test(item.docType)
          ? "LOST"
          : "WON";
        derivedDeals.push({
          id: `doc-deal-${crypto.randomUUID()}`,
          workspaceId: parsed.workspaceId,
          dealTitle: item.filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
          clientName: item.clientName || "Client",
          clientDomain: null,
          industry: item.industry || "Enterprise SaaS",
          dealValue: 150000,
          outcome,
          winningCompetitor: null,
          primaryReasons: [item.docType],
          pricingModel: "Uploaded Proposal",
          summary: item.summary,
          dealOwner: "Proposal Upload",
          leadEngineer: "Solutions Architect",
          source: `Uploaded Proposal (${item.filename})`,
          closedAt: !Number.isNaN(Date.parse(item.effectiveDate))
            ? new Date(item.effectiveDate).toISOString()
            : new Date().toISOString(),
          isSeed: false,
        });
      }
    }

    let hindsightRetained = false;
    let hindsightError: string | null = null;
    if (isHindsightConfigured() && validItems.length > 0) {
      try {
        await retainBatchMemories(
          parsed.memoryBankId,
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
          { async: false }
        );
        hindsightRetained = true;
      } catch (err) {
        hindsightError =
          err instanceof Error ? err.message : "Hindsight retainBatch failed";
      }
    }

    return NextResponse.json({
      ok: true,
      ready_count: readyCount,
      pending_count: pendingCount,
      failed_count: failedCount,
      skipped_scanned: parsed.items.length - validItems.length,
      hindsightRetained,
      hindsightError,
      docs,
      derivedDeals,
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
