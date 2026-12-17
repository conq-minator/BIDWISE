/**
 * Fetches real single-company CRM pipeline data + real federal IT contract awards
 * from USAspending.gov for two distinct organizations:
 *   1. Booz Allen Hamilton (ORG-BAH-2026)
 *   2. Accenture Federal Services (ORG-AFS-2026)
 *
 * Raw downloads are saved outside the Git repo in ../raw-assets/.
 * Run via: npx tsx scripts/fetch-real-data.ts (or node with --experimental-strip-types)
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import Papa from "papaparse";

const RAW_ASSETS_DIR = path.resolve(process.cwd(), "..", "raw-assets");
const CRM_CSV_URL =
  "https://raw.githubusercontent.com/ikebude/CRM-Sales-Analysis/main/sales_pipeline.csv";
const USASPENDING_URL =
  "https://api.usaspending.gov/api/v2/search/spending_by_award/";

async function fetchUsaspendingAwards(recipient: string, limit: number) {
  const payload = {
    filters: {
      award_type_codes: ["A", "B", "C", "D"],
      recipient_search_text: [recipient],
    },
    fields: [
      "Award ID",
      "Recipient Name",
      "Award Amount",
      "Awarding Agency",
      "Description",
      "Start Date",
    ],
    limit,
    page: 1,
    sort: "Award Amount",
    order: "desc",
  };

  const res = await fetch(USASPENDING_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(
      `USAspending API error for ${recipient}: HTTP ${res.status} ${await res.text()}`
    );
  }

  return res.json();
}

export async function runFetchRealData() {
  fs.mkdirSync(RAW_ASSETS_DIR, { recursive: true });

  // 1. Fetch Maven CRM sales_pipeline.csv
  console.log("Fetching Maven CRM sales_pipeline.csv...");
  const csvRes = await fetch(CRM_CSV_URL);
  if (!csvRes.ok) {
    throw new Error(`Failed to fetch CSV: HTTP ${csvRes.status}`);
  }
  const csvText = await csvRes.text();
  fs.writeFileSync(path.join(RAW_ASSETS_DIR, "sales_pipeline.csv"), csvText, "utf-8");

  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });
  const headers = parsed.meta.fields || [];
  console.log("CRM CSV Headers:", headers);

  // Extract a clean 40-deal slice (20 Won, 20 Lost) with real sales_agent, account, close_value, close_date
  const closedRows = parsed.data.filter((r) => {
    const stage = (r.deal_stage || "").toLowerCase();
    return (stage === "won" || stage === "lost") && r.account && r.sales_agent;
  });

  const wonSlice = closedRows
    .filter((r) => (r.deal_stage || "").toLowerCase() === "won")
    .slice(0, 22);
  const lostSlice = closedRows
    .filter((r) => (r.deal_stage || "").toLowerCase() === "lost")
    .slice(0, 18);
  const crmSlice = [...wonSlice, ...lostSlice];

  fs.writeFileSync(
    path.join(RAW_ASSETS_DIR, "crm_40_deals.json"),
    JSON.stringify({ headers, count: crmSlice.length, deals: crmSlice }, null, 2),
    "utf-8"
  );

  // 2. Fetch USAspending.gov awards for Booz Allen Hamilton (15) & Accenture Federal Services (10)
  console.log("Fetching USAspending.gov awards for Booz Allen Hamilton...");
  const bahAwards = await fetchUsaspendingAwards("BOOZ ALLEN HAMILTON", 15);
  fs.writeFileSync(
    path.join(RAW_ASSETS_DIR, "usaspending-contracts.json"),
    JSON.stringify(bahAwards, null, 2),
    "utf-8"
  );

  console.log("Fetching USAspending.gov awards for Accenture Federal Services...");
  const afsAwards = await fetchUsaspendingAwards("ACCENTURE FEDERAL SERVICES", 10);
  fs.writeFileSync(
    path.join(RAW_ASSETS_DIR, "usaspending-afs-contracts.json"),
    JSON.stringify(afsAwards, null, 2),
    "utf-8"
  );

  console.log(
    `Done! Saved CRM (${crmSlice.length} deals), BAH (${
      bahAwards?.results?.length ?? 0
    } awards), AFS (${afsAwards?.results?.length ?? 0} awards) to ${RAW_ASSETS_DIR}`
  );

  return {
    crmCount: crmSlice.length,
    bahCount: bahAwards?.results?.length ?? 0,
    afsCount: afsAwards?.results?.length ?? 0,
    headers,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runFetchRealData().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
