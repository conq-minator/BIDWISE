import { NextRequest, NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, deals, rfps, ingestedDocs } from "@/db/schema";
import { DEMO_WORKSPACE_ID } from "@/lib/seed-data";
import { fetchPlaybookCards, isHindsightConfigured } from "@/lib/hindsight";

export async function GET(req: NextRequest) {
  ensureDbSchema();
  const workspaceId =
    req.nextUrl.searchParams.get("workspaceId") || DEMO_WORKSPACE_ID;

  const ws = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .get();

  if (!ws) {
    return NextResponse.json(
      { ok: false, error: "Workspace not found" },
      { status: 404 }
    );
  }

  const allDeals = db
    .select()
    .from(deals)
    .where(eq(deals.workspaceId, workspaceId))
    .orderBy(desc(deals.closedAt))
    .all();

  const allRfps = db
    .select()
    .from(rfps)
    .where(eq(rfps.workspaceId, workspaceId))
    .orderBy(desc(rfps.createdAt))
    .all();

  const docsCount = db
    .select()
    .from(ingestedDocs)
    .where(eq(ingestedDocs.workspaceId, workspaceId))
    .all().length;

  const totalDeals = allDeals.length;
  const wonDeals = allDeals.filter((d) => d.outcome === "WON").length;
  const winRate = totalDeals > 0 ? Math.round((wonDeals / totalDeals) * 100) : 0;

  const avgMatchScore =
    allRfps.length > 0
      ? Math.round(
          allRfps.reduce((acc, r) => acc + r.overallScore, 0) / allRfps.length
        )
      : 0;

  // Industry breakdown
  const industryMap = new Map<
    string,
    { industry: string; won: number; lost: number }
  >();
  for (const d of allDeals) {
    const entry = industryMap.get(d.industry) || {
      industry: d.industry,
      won: 0,
      lost: 0,
    };
    if (d.outcome === "WON") entry.won++;
    else entry.lost++;
    industryMap.set(d.industry, entry);
  }

  // Loss drivers
  const lossDriverMap = new Map<string, number>();
  for (const d of allDeals) {
    if (d.outcome !== "LOST") continue;
    try {
      const reasons = JSON.parse(d.primaryReasons) as string[];
      for (const r of reasons) {
        lossDriverMap.set(r, (lossDriverMap.get(r) || 0) + 1);
      }
    } catch {
      // ignore
    }
  }

  const topLossDrivers = Array.from(lossDriverMap.entries())
    .map(([driver, count]) => ({ driver, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const playbooks = isHindsightConfigured()
    ? await fetchPlaybookCards(ws.memoryBankId).catch(() => [])
    : [];

  return NextResponse.json({
    ok: true,
    workspace: ws,
    kpis: {
      totalDeals,
      wonDeals,
      winRate,
      avgMatchScore,
      playbooksCount: playbooks.length,
      topLossDriver: topLossDrivers[0]?.driver || "None logged yet",
      docsCount,
    },
    industryBreakdown: Array.from(industryMap.values()),
    topLossDrivers,
    playbooks,
    recentRfps: allRfps.slice(0, 8),
  });
}
