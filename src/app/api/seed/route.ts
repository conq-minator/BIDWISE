import { NextRequest, NextResponse } from "next/server";
import {
  DEMO_WORKSPACE_ID,
  AFS_WORKSPACE_ID,
  ORG_TEMPLATES,
  BAH_SEED_DEALS,
  AFS_SEED_DEALS,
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
  const body = await req.json().catch(() => ({}));
  const workspaceId = (body?.workspaceId as string) || DEMO_WORKSPACE_ID;

  const isAfs = workspaceId === AFS_WORKSPACE_ID;
  const tpl = isAfs ? ORG_TEMPLATES.afs : ORG_TEMPLATES.bah;
  const memoryBankId = (body?.memoryBankId as string) || tpl.memoryBankId;
  const knowledgeBankId = (body?.knowledgeBankId as string) || tpl.knowledgeBankId;
  const dealsToSync = isAfs ? AFS_SEED_DEALS : BAH_SEED_DEALS;

  if (!isHindsightConfigured()) {
    return NextResponse.json({
      ok: true,
      workspaceId,
      totalSeedDeals: dealsToSync.length,
      hindsightSynced: false,
      hindsightError: "HINDSIGHT_API_KEY not configured",
    });
  }

  try {
    await ensureWorkspaceBanks({
      memoryBankId,
      knowledgeBankId,
      companyName: tpl.name,
      background: `${tpl.offerings} Target industries: ${tpl.targetIndustries}.`,
    });

    if (!isAfs) {
      for (const doc of SEED_KNOWLEDGE_DOCS) {
        await ingestDocumentToKnowledgeBank(knowledgeBankId, {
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
    }

    await retainBatchMemories(
      memoryBankId,
      dealsToSync.map((d) => ({
        content: `Deal "${d.dealTitle}" with ${d.clientName} (${d.industry}, $${d.dealValue.toLocaleString()}) led by Deal Owner ${d.dealOwner} and Solutions Architect ${d.leadEngineer} ended as ${d.outcome}.${
          d.winningCompetitor ? ` Competitor: ${d.winningCompetitor}.` : ""
        } Pricing model: ${d.pricingModel}. Key reasons: ${d.primaryReasons.join(", ")}. Summary: ${d.summary}`,
        timestamp: d.closedAt,
        context: `Historical B2B Deal Outcome (${d.industry} - ${d.outcome})`,
        tags: [
          d.industry,
          d.outcome,
          d.dealOwner,
          ...(d.winningCompetitor ? [d.winningCompetitor] : []),
        ],
        metadata: {
          deal_id: d.id,
          client: d.clientName,
          industry: d.industry,
          outcome: d.outcome,
          deal_owner: d.dealOwner,
          lead_engineer: d.leadEngineer,
          deal_value: String(d.dealValue),
          competitor: d.winningCompetitor || "none",
        },
      })),
      { documentId: `bidsight-seed-${tpl.slug}`, async: true }
    );

    const models = isAfs
      ? [
          {
            id: "playbook-afs-federal",
            name: "Accenture Federal Delivery Playbook",
            sourceQuery:
              "Summarize winning federal delivery patterns, ATO compliance, and Section 508 gaps from Accenture Federal Services deals.",
            tags: ["HealthTech", "FinTech"],
          },
        ]
      : [
          {
            id: "playbook-fintech-pricing",
            name: "FinTech Enterprise Pricing & Rep Playbook",
            sourceQuery:
              "Compare winning vs losing FinTech proposals by pricing structure, phased discovery, and which Deal Owners (e.g. Darcel Schlecht vs Zane Levy) win most consistently.",
            tags: ["FinTech"],
          },
          {
            id: "battlecard-vanguard-systems",
            name: "Counter-Vanguard Systems Battlecard",
            sourceQuery:
              "How did Vanguard Systems beat us in past bids, and what counter-offers (14-day POC, 99.95% SLA credits) won against them?",
            tags: ["Vanguard Systems"],
          },
          {
            id: "playbook-healthtech-compliance",
            name: "HealthTech HIPAA & Federal Compliance Playbook",
            sourceQuery:
              "Where should HIPAA BAA and encryption architecture appear in HealthTech proposals, and which Deal Owners lead winning HealthTech/Federal bids?",
            tags: ["HealthTech"],
          },
        ];

    await ensureAndRefreshMentalModels(memoryBankId, models);

    return NextResponse.json({
      ok: true,
      workspaceId,
      totalSeedDeals: dealsToSync.length,
      hindsightSynced: true,
      hindsightError: null,
    });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      workspaceId,
      totalSeedDeals: dealsToSync.length,
      hindsightSynced: false,
      hindsightError:
        err instanceof Error ? err.message : "Hindsight sync failed",
    });
  }
}
