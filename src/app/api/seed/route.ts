import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import {
  workspaces,
  deals,
  ingestedDocs,
  rfps,
  drafts,
  deviationAlerts,
  debriefs,
} from "@/db/schema";
import {
  DEMO_WORKSPACE,
  DEMO_WORKSPACE_ID,
  SEED_DEALS,
  SEED_KNOWLEDGE_DOCS,
} from "@/lib/seed-data";
import {
  ensureWorkspaceBanks,
  ingestDocumentToKnowledgeBank,
  retainBatchMemories,
  ensureAndRefreshMentalModels,
  isHindsightConfigured,
} from "@/lib/hindsight";

export async function POST(req: NextRequest) {
  ensureDbSchema();
  const body = await req.json().catch(() => ({}));
  const resetNonSeed = Boolean(body?.reset);

  // 1. Upsert Demo Workspace in SQLite
  const existingWs = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, DEMO_WORKSPACE_ID))
    .get();

  if (!existingWs) {
    db.insert(workspaces)
      .values({
        ...DEMO_WORKSPACE,
        createdAt: new Date().toISOString(),
      })
      .run();
  }

  if (resetNonSeed) {
    db.delete(deviationAlerts).run();
    db.delete(drafts).run();
    db.delete(rfps).run();
    db.delete(debriefs).run();
    const allDeals = db
      .select()
      .from(deals)
      .where(eq(deals.workspaceId, DEMO_WORKSPACE_ID))
      .all();
    for (const d of allDeals) {
      if (!d.isSeed) {
        db.delete(deals).where(eq(deals.id, d.id)).run();
      }
    }
  }

  // 2. Idempotent insert of 18 historical deals into SQLite
  let insertedDeals = 0;
  for (const d of SEED_DEALS) {
    const found = db.select().from(deals).where(eq(deals.id, d.id)).get();
    if (!found) {
      db.insert(deals)
        .values({
          id: d.id,
          workspaceId: DEMO_WORKSPACE_ID,
          dealTitle: d.dealTitle,
          clientName: d.clientName,
          clientDomain: d.clientDomain,
          industry: d.industry,
          dealValue: d.dealValue,
          outcome: d.outcome,
          winningCompetitor: d.winningCompetitor,
          primaryReasons: JSON.stringify(d.primaryReasons),
          pricingModel: d.pricingModel,
          summary: d.summary,
          closedAt: d.closedAt,
          isSeed: true,
        })
        .run();
      insertedDeals++;
    }
  }

  // 3. Idempotent insert of Knowledge Docs metadata in SQLite
  for (const doc of SEED_KNOWLEDGE_DOCS) {
    const docId = `seed-doc-${doc.filename}`;
    const found = db
      .select()
      .from(ingestedDocs)
      .where(eq(ingestedDocs.id, docId))
      .get();
    if (!found) {
      db.insert(ingestedDocs)
        .values({
          id: docId,
          workspaceId: DEMO_WORKSPACE_ID,
          filename: doc.filename,
          clientName: doc.clientName,
          industry: doc.industry,
          docType: doc.docType,
          effectiveDate: doc.effectiveDate,
          freshnessTier: "ACTIVE",
          piiRedacted: true,
          status: "ready",
          createdAt: new Date().toISOString(),
        })
        .run();
    }
  }

  // 4. Populate Hindsight Cloud (Dual-Bank) if API key is configured
  let hindsightSynced = false;
  let hindsightError: string | null = null;

  if (isHindsightConfigured()) {
    try {
      await ensureWorkspaceBanks({
        memoryBankId: DEMO_WORKSPACE.memoryBankId,
        knowledgeBankId: DEMO_WORKSPACE.knowledgeBankId,
        companyName: DEMO_WORKSPACE.name,
        background: `${DEMO_WORKSPACE.offerings} Target industries: ${DEMO_WORKSPACE.targetIndustries}.`,
      });

      // Upload Knowledge Bank passages
      for (const doc of SEED_KNOWLEDGE_DOCS) {
        await ingestDocumentToKnowledgeBank(DEMO_WORKSPACE.knowledgeBankId, {
          filename: doc.filename,
          text: doc.text,
          tags: [doc.industry, "approved_proposal"],
          metadata: {
            client: doc.clientName,
            industry: doc.industry,
            freshness_tier: "ACTIVE",
            effective_date: doc.effectiveDate,
          },
        });
      }

      // Batch-retain all 18 historical deals with chronological timestamps
      if (insertedDeals > 0 || resetNonSeed) {
        await retainBatchMemories(
          DEMO_WORKSPACE.memoryBankId,
          SEED_DEALS.map((d) => ({
            content: `Deal "${d.dealTitle}" with ${d.clientName} (${d.industry}, $${d.dealValue.toLocaleString()}) ended as ${d.outcome}.${
              d.winningCompetitor
                ? ` Competed against / lost to: ${d.winningCompetitor}.`
                : ""
            } Pricing model: ${d.pricingModel}. Key reasons: ${d.primaryReasons.join(", ")}. Summary: ${d.summary}`,
            timestamp: d.closedAt,
            context: `Historical B2B RFP Deal Outcome (${d.industry} - ${d.outcome})`,
            tags: [
              d.industry,
              d.outcome,
              ...(d.winningCompetitor ? [d.winningCompetitor] : []),
            ],
            metadata: {
              deal_id: d.id,
              client: d.clientName,
              industry: d.industry,
              outcome: d.outcome,
              deal_value: String(d.dealValue),
              competitor: d.winningCompetitor || "none",
            },
          })),
          { documentId: "bidsight-seed-deals-2026", async: true }
        );
      }

      // Create / Refresh Mental Models for live Playbooks
      await ensureAndRefreshMentalModels(DEMO_WORKSPACE.memoryBankId, [
        {
          id: "playbook-fintech-pricing",
          name: "FinTech Enterprise Pricing Playbook",
          sourceQuery:
            "Compare winning vs losing FinTech proposals by pricing structure, phased discovery, and milestone terms.",
          tags: ["FinTech"],
        },
        {
          id: "battlecard-vanguard-systems",
          name: "Counter-Vanguard Systems Battlecard",
          sourceQuery:
            "How did Vanguard Systems beat us in past bids, and what counter-offers (POC, SLA credits) won against them?",
          tags: ["Vanguard Systems"],
        },
        {
          id: "playbook-healthtech-compliance",
          name: "HealthTech HIPAA Compliance Structure",
          sourceQuery:
            "Where should HIPAA BAA and encryption architecture appear in HealthTech proposals based on past wins and losses?",
          tags: ["HealthTech"],
        },
      ]);

      hindsightSynced = true;
    } catch (err) {
      hindsightError =
        err instanceof Error ? err.message : "Hindsight sync failed";
    }
  }

  return NextResponse.json({
    ok: true,
    workspaceId: DEMO_WORKSPACE_ID,
    insertedDeals,
    totalSeedDeals: SEED_DEALS.length,
    hindsightSynced,
    hindsightError,
  });
}
