import { saveDraft, saveRfp } from "@/lib/firestore-service";
import type {
  DealRecord,
  DraftRecord,
  IngestedDocRecord,
  RfpRecord,
  WorkspaceRecord,
} from "@/types/bidsight";

function computeTopValue(values: string[], fallback: string): string {
  const counts = new Map<string, number>();
  for (const v of values) {
    const clean = v.trim();
    if (!clean) continue;
    counts.set(clean, (counts.get(clean) || 0) + 1);
  }
  let best = fallback;
  let max = 0;
  for (const [k, c] of counts.entries()) {
    if (c > max) {
      max = c;
      best = k;
    }
  }
  return best;
}

function buildSynthesizedRfpInput(
  workspace: WorkspaceRecord,
  deals: DealRecord[],
  docs: IngestedDocRecord[]
) {
  const industries = [
    ...deals.map((d) => d.industry),
    ...docs.map((d) => d.industry || ""),
    ...(workspace.targetIndustries || "").split(","),
  ];
  const primaryIndustry = computeTopValue(industries, "Enterprise SaaS");

  const competitors = deals
    .map((d) => d.winningCompetitor || "")
    .filter(Boolean);
  const topCompetitor = competitors.length > 0 ? computeTopValue(competitors, "") : null;

  const avgValueRaw =
    deals.length > 0
      ? Math.round(
          deals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0) /
            deals.length
        )
      : 180000;
  const dealValue = Math.max(50000, Math.round(avgValueRaw / 5000) * 5000 || 180000);

  const owners = deals.map((d) => d.dealOwner || "").filter((o) => o && o !== "Proposal Upload" && o !== "Unassigned Rep");
  const topOwner = owners.length > 0 ? computeTopValue(owners, "") : null;

  const docTitles = docs
    .slice(0, 4)
    .map((d) => `${d.docType}: ${d.filename} (${d.clientName})`)
    .join("; ");
  const dealHighlights = deals
    .slice(0, 4)
    .map(
      (d) =>
        `${d.dealTitle} (${d.outcome}${
          d.winningCompetitor ? ` vs ${d.winningCompetitor}` : ""
        }): ${d.primaryReasons.slice(0, 2).join(", ")}`
    )
    .join(" | ");

  const ownerStatsMap = new Map<string, { won: number; total: number }>();
  for (const d of deals) {
    const owner = d.dealOwner || "Sales Lead";
    const cur = ownerStatsMap.get(owner) || { won: 0, total: 0 };
    cur.total++;
    if (d.outcome === "WON") cur.won++;
    ownerStatsMap.set(owner, cur);
  }
  const ownerSummary = Array.from(ownerStatsMap.entries())
    .map(
      ([owner, s]) =>
        `${owner}: ${s.won}/${s.total} won (${Math.round((s.won / s.total) * 100)}%)`
    )
    .join("; ");

  const clientName = `${primaryIndustry} Flagship Prospect`;
  const title = `${primaryIndustry} ${workspace.offerings.split(",")[0]?.trim() || "Platform"} Modernization RFP`;
  const rawText = [
    `Request for Proposal: ${title}`,
    `Issuing Organization: ${clientName} (${primaryIndustry})`,
    `Target Budget: $${dealValue.toLocaleString()}`,
    `Scope & Objectives: Deliver ${workspace.offerings} tailored for ${primaryIndustry} enterprise operations with phased delivery milestones, security & compliance verification, and measurable SLA guarantees.`,
    topCompetitor
      ? `Competitive Context: Incumbent/competing vendor ${topCompetitor} is expected to bid.`
      : "",
    docTitles ? `Reference Knowledge Context: ${docTitles}.` : "",
    dealHighlights ? `Historical Deal Context: ${dealHighlights}.` : "",
    `Required Proposal Sections: 1. Executive Summary & Strategic Fit, 2. Technical & Compliance Architecture, 3. Commercial & Phased Pricing Model, 4. Delivery Timeline & Risk Mitigation.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    title,
    clientName,
    industry: primaryIndustry,
    dealValue,
    knownCompetitor: topCompetitor,
    dealOwner: topOwner,
    ownerSummary,
    rawText,
  };
}

export async function autoBootstrapOrUpdateProposal(params: {
  workspace: WorkspaceRecord;
  deals: DealRecord[];
  docs: IngestedDocRecord[];
  existingRfps: RfpRecord[];
  existingDrafts: DraftRecord[];
  forceUpdate?: boolean;
}): Promise<{
  action: "created" | "updated";
  rfp: RfpRecord;
  draft: DraftRecord;
} | null> {
  const { workspace, deals, docs, existingRfps, existingDrafts, forceUpdate } =
    params;

  if (deals.length === 0 && docs.length === 0) {
    return null;
  }

  // Case 1: No RFPs exist yet for this workspace -> analyze an RFP + draft Hindsight proposal
  if (existingRfps.length === 0) {
    const synth = buildSynthesizedRfpInput(workspace, deals, docs);
    const analyzeRes = await fetch("/api/rfp/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        offerings: workspace.offerings,
        typicalDealRange: workspace.typicalDealRange,
        memoryBankId: workspace.memoryBankId,
        title: synth.title,
        clientName: synth.clientName,
        clientDomain: null,
        industry: synth.industry,
        dealValue: synth.dealValue,
        knownCompetitor: synth.knownCompetitor,
        dealOwner: synth.dealOwner,
        rawText: synth.rawText,
        ownerSummary: synth.ownerSummary,
      }),
    });

    const analyzeJson = await analyzeRes.json();
    if (!analyzeJson.ok || !analyzeJson.rfpId) {
      throw new Error(analyzeJson.error || "Auto RFP analysis failed");
    }

    const rfpRecord: RfpRecord = {
      id: analyzeJson.rfpId,
      workspaceId: workspace.id,
      title: synth.title,
      clientName: synth.clientName,
      clientDomain: null,
      industry: synth.industry,
      dealValue: synth.dealValue,
      knownCompetitor: synth.knownCompetitor,
      dealOwner:
        analyzeJson.matchScore?.recommended_bid_lead?.dealOwner ||
        synth.dealOwner ||
        "Sales Lead",
      leadEngineer:
        analyzeJson.matchScore?.recommended_bid_lead?.leadEngineer ||
        "Solutions Architect",
      rawText: synth.rawText,
      parsedRequirements: analyzeJson.parsedRequirements || [],
      matchScore: analyzeJson.matchScore,
      overallScore: analyzeJson.matchScore?.overall_score ?? 75,
      recommendation: analyzeJson.matchScore?.recommendation ?? "BID",
      createdAt: new Date().toISOString(),
    };
    await saveRfp(rfpRecord);

    const genRes = await fetch("/api/proposal/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "hindsight",
        rfp: rfpRecord,
        workspace,
      }),
    });
    const genJson = await genRes.json();
    if (!genJson.ok || !genJson.draft) {
      throw new Error(genJson.error || "Auto proposal generation failed");
    }

    const draftRecord = genJson.draft as DraftRecord;
    await saveDraft(draftRecord);
    return { action: "created", rfp: rfpRecord, draft: draftRecord };
  }

  // Case 2: RFP exists — generate if missing hindsight draft or if workspace data is newer than draft
  const latestRfp = existingRfps[0];
  const existingHindsight = existingDrafts.find(
    (d) => d.rfpId === latestRfp.id && d.mode === "hindsight"
  );
  const isStale = Boolean(
    workspace.dataUpdatedAt &&
      existingHindsight?.updatedAt &&
      workspace.dataUpdatedAt > existingHindsight.updatedAt
  );

  if (!existingHindsight || forceUpdate || isStale) {
    const genRes = await fetch("/api/proposal/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "hindsight",
        rfp: latestRfp,
        workspace,
      }),
    });
    const genJson = await genRes.json();
    if (!genJson.ok || !genJson.draft) {
      throw new Error(genJson.error || "Auto proposal update failed");
    }
    const draftRecord = genJson.draft as DraftRecord;
    await saveDraft(draftRecord);
    return { action: "updated", rfp: latestRfp, draft: draftRecord };
  }

  return null;
}
