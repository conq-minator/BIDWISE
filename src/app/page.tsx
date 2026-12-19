"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  TrendingUp,
  Brain,
  Target,
  AlertTriangle,
  Plus,
  Database,
  ArrowRight,
  Sparkles,
  FileText,
  RefreshCw,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-context";
import {
  listDeals,
  listRfps,
  listIngestedDocs,
  listWorkspaceDrafts,
  reseedWorkspaceDeals,
  updateWorkspacePlaybooks,
} from "@/lib/firestore-service";
import { autoBootstrapOrUpdateProposal } from "@/lib/auto-proposal";
import { BAH_SEED_DEALS, SEED_KNOWLEDGE_DOCS } from "@/lib/seed-data";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  DealRecord,
  IngestedDocRecord,
  OwnerStats,
  PlaybookCard,
  RfpRecord,
} from "@/types/bidsight";

function formatAge(iso: string | null): string {
  if (!iso) return "Not cached";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.round(mins / 60)}h ago`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { activeWorkspaceId, activeWorkspace, refreshWorkspaces } =
    useWorkspace();

  const DEFAULT_DEMO_PLAYBOOKS: PlaybookCard[] = [
    {
      id: "inbuilt-fintech-playbook",
      title: "FinTech Enterprise Pricing & Rep Playbook",
      industry: "FinTech",
      pattern_summary:
        "4/4 FinTech wins used Phased Milestone + 2-Week Paid Discovery; 3/3 losses quoted a Rigid Upfront Fixed Fee. Counter Vanguard Systems' 30-day sandbox with a 14-day zero-risk POC + 99.95% SLA credits.",
      evidence_count: 7,
      win_rate_impact: "Synthesized Mental Model",
      source_type: "mental_model",
    },
    {
      id: "inbuilt-healthtech-playbook",
      title: "HealthTech HIPAA Compliance Structure",
      industry: "HealthTech",
      pattern_summary:
        "Winning HealthTech bids place mutual HIPAA BAA terms and AES-256/TLS 1.3 encryption architecture in Section 1 (Executive Summary). Burying compliance in Appendix C caused security screening losses.",
      evidence_count: 4,
      win_rate_impact: "Synthesized Mental Model",
      source_type: "mental_model",
    },
  ];

  const [deals, setDeals] = useState<DealRecord[]>(BAH_SEED_DEALS);
  const [rfps, setRfps] = useState<RfpRecord[]>([]);
  const [docs, setDocs] = useState<IngestedDocRecord[]>([]);
  const [docsCount, setDocsCount] = useState(SEED_KNOWLEDGE_DOCS.length);
  const [playbooks, setPlaybooks] = useState<PlaybookCard[]>(DEFAULT_DEMO_PLAYBOOKS);
  const [playbooksUpdatedAt, setPlaybooksUpdatedAt] = useState<string | null>(
    "2026-12-17T12:00:00Z"
  );
  const [loading, setLoading] = useState(false);
  const [refreshingPlaybooks, setRefreshingPlaybooks] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const inflightPlaybookRef = useRef<string | null>(null);
  const inflightAutoRfpRef = useRef<string | null>(null);

  const refreshPlaybooksFromHindsight = useCallback(
    async (wsId: string, memoryBankId: string, showToast = false) => {
      if (inflightPlaybookRef.current === wsId) return;
      inflightPlaybookRef.current = wsId;
      setRefreshingPlaybooks(true);
      try {
        const res = await fetch("/api/dashboard/playbooks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ memoryBankId }),
        });
        const json = await res.json();
        if (json.ok && Array.isArray(json.playbooks)) {
          setPlaybooks(json.playbooks);
          setPlaybooksUpdatedAt(new Date().toISOString());
          await updateWorkspacePlaybooks(wsId, json.playbooks);
          if (showToast) toast.success("Playbooks refreshed & cached in Firestore");
        }
      } finally {
        inflightPlaybookRef.current = null;
        setRefreshingPlaybooks(false);
      }
    },
    []
  );

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspaceId || !activeWorkspace) {
      setLoading(false);
      return;
    }
    if (!activeWorkspace.isDemo) {
      setDeals([]);
      setRfps([]);
      setDocs([]);
      setDocsCount(0);
      setPlaybooks([]);
    }
    setLoading(true);
    try {
      const [dealList, rfpList, docList] = await Promise.all([
        listDeals(activeWorkspaceId),
        listRfps(activeWorkspaceId),
        listIngestedDocs(activeWorkspaceId),
      ]);
      // For Demo Workspace, keep inbuilt real deals if Firestore hasn't finished seeding yet
      const effectiveDeals =
        dealList.length > 0
          ? dealList
          : activeWorkspace.isDemo
          ? BAH_SEED_DEALS
          : [];
      setDeals(effectiveDeals);
      setRfps(rfpList);
      setDocs(docList);
      setDocsCount(
        docList.length > 0
          ? docList.length
          : activeWorkspace.isDemo
          ? SEED_KNOWLEDGE_DOCS.length
          : 0
      );

      // Strict Cache-First: serve cachedPlaybooks from Firestore with ZERO LLM calls on reload
      if (
        activeWorkspace.cachedPlaybooks &&
        activeWorkspace.cachedPlaybooks.length > 0
      ) {
        setPlaybooks(activeWorkspace.cachedPlaybooks);
        setPlaybooksUpdatedAt(activeWorkspace.playbooksUpdatedAt);
      } else if (dealList.length > 0) {
        await refreshPlaybooksFromHindsight(
          activeWorkspace.id,
          activeWorkspace.memoryBankId,
          false
        );
      } else if (activeWorkspace.isDemo) {
        setPlaybooks(DEFAULT_DEMO_PLAYBOOKS);
      } else {
        setPlaybooks([]);
        setPlaybooksUpdatedAt(null);
      }

      // Auto-create initial RFP & Proposal Studio draft if org has uploaded data but 0 RFPs yet
      if (
        !activeWorkspace.isDemo &&
        rfpList.length === 0 &&
        (dealList.length > 0 || docList.length > 0) &&
        inflightAutoRfpRef.current !== activeWorkspace.id
      ) {
        inflightAutoRfpRef.current = activeWorkspace.id;
        autoBootstrapOrUpdateProposal({
          workspace: activeWorkspace,
          deals: dealList,
          docs: docList,
          existingRfps: rfpList,
          existingDrafts: await listWorkspaceDrafts(activeWorkspace.id),
        })
          .then((res) => {
            if (res?.rfp) {
              setRfps([res.rfp]);
              toast.success("Auto-generated initial RFP Match Score & Proposal Studio draft");
            }
          })
          .catch(() => null);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, activeWorkspace, refreshPlaybooksFromHindsight]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSeed = async () => {
    if (!user || !activeWorkspace) return;
    setSeeding(true);
    try {
      const count = await reseedWorkspaceDeals(activeWorkspace.id, user);
      const res = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          memoryBankId: activeWorkspace.memoryBankId,
          knowledgeBankId: activeWorkspace.knowledgeBankId,
        }),
      });
      const json = await res.json();
      await refreshPlaybooksFromHindsight(
        activeWorkspace.id,
        activeWorkspace.memoryBankId,
        false
      );
      await refreshWorkspaces();
      toast.success(
        `Seeded ${count} real deals (USAspending.gov + Maven CRM)${
          json.hindsightSynced ? " & synced to Hindsight" : ""
        }`
      );
      await loadDashboard();
    } finally {
      setSeeding(false);
    }
  };

  // Compute KPIs & Breakdowns locally from Firestore records (0 LLM tokens)
  const totalDeals = deals.length;
  const wonDeals = deals.filter((d) => d.outcome === "WON").length;
  const winRate = totalDeals > 0 ? Math.round((wonDeals / totalDeals) * 100) : 0;
  const avgMatchScore =
    rfps.length > 0
      ? Math.round(rfps.reduce((a, r) => a + r.overallScore, 0) / rfps.length)
      : 0;

  const industryMap = new Map<
    string,
    { industry: string; won: number; lost: number }
  >();
  for (const d of deals) {
    const entry = industryMap.get(d.industry) || {
      industry: d.industry,
      won: 0,
      lost: 0,
    };
    if (d.outcome === "WON") entry.won++;
    else entry.lost++;
    industryMap.set(d.industry, entry);
  }

  const lossDriverMap = new Map<string, number>();
  for (const d of deals) {
    if (d.outcome !== "LOST") continue;
    for (const r of d.primaryReasons || []) {
      lossDriverMap.set(r, (lossDriverMap.get(r) || 0) + 1);
    }
  }
  const topLossDrivers = Array.from(lossDriverMap.entries())
    .map(([driver, count]) => ({ driver, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Deal Ownership mini-table computation
  const ownerMap = new Map<
    string,
    {
      won: number;
      lost: number;
      verticalWins: Map<string, number>;
    }
  >();
  for (const d of deals) {
    const owner = d.dealOwner || "Unassigned";
    const entry = ownerMap.get(owner) || {
      won: 0,
      lost: 0,
      verticalWins: new Map<string, number>(),
    };
    if (d.outcome === "WON") {
      entry.won++;
      entry.verticalWins.set(
        d.industry,
        (entry.verticalWins.get(d.industry) || 0) + 1
      );
    } else {
      entry.lost++;
    }
    ownerMap.set(owner, entry);
  }
  const ownerStats: OwnerStats[] = Array.from(ownerMap.entries())
    .map(([dealOwner, val]) => {
      const total = val.won + val.lost;
      const topVert =
        Array.from(val.verticalWins.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
        "General";
      return {
        dealOwner,
        won: val.won,
        lost: val.lost,
        total,
        winRate: total > 0 ? Math.round((val.won / total) * 100) : 0,
        strongestVertical: topVert,
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
              Proposal Intelligence Overview
            </h1>
            {activeWorkspace?.orgCode && (
              <Badge variant="outline" className="font-mono text-[10px]">
                {activeWorkspace.orgCode}
              </Badge>
            )}
          </div>
          <p className="text-sm text-zinc-500">
            {activeWorkspace?.name || "Booz Allen Hamilton (Demo)"} ·{" "}
            {loading ? "Loading deals..." : `${totalDeals} deals (USAspending.gov + Maven CRM)`} ·{" "}
            {loading ? "..." : `${docsCount} Knowledge Bank docs`}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {activeWorkspace?.isDemo && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleSeed}
              disabled={seeding}
            >
              <Database className="mr-1.5 h-3.5 w-3.5" />
              {seeding ? "Syncing Real Data..." : "Re-sync Real Dataset"}
            </Button>
          )}
          <Link href="/rfp/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Analyze New RFP
          </Link>
        </div>
      </div>

      {/* Empty state */}
      {!loading && totalDeals === 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-amber-950">
                No historical deals loaded in this workspace yet.
              </p>
              <p className="text-xs text-amber-800">
                {activeWorkspace?.isDemo
                  ? "Seed real USAspending.gov + Maven CRM deals into Firestore & Hindsight."
                  : "Upload your past proposals or CRM CSV in Onboarding."}
              </p>
            </div>
            {activeWorkspace?.isDemo ? (
              <Button size="sm" onClick={handleSeed} disabled={seeding}>
                {seeding ? "Seeding..." : "Seed Real Workspace Data"}
              </Button>
            ) : (
              <Link href="/onboarding" className={buttonVariants({ size: "sm" })}>
                Open Onboarding Wizard
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-medium text-zinc-500">
              Overall Win Rate
            </CardDescription>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {loading ? "—" : `${winRate}%`}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {loading ? "Syncing Firestore..." : `${wonDeals} won out of ${totalDeals} deals`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-medium text-zinc-500">
              Active Learned Playbooks
            </CardDescription>
            <Brain className="h-4 w-4 text-zinc-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {playbooks.length}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Cached Mental Models ({formatAge(playbooksUpdatedAt)})
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-medium text-zinc-500">
              Avg Proposal Match Score
            </CardDescription>
            <Target className="h-4 w-4 text-zinc-700" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-zinc-900">
              {avgMatchScore ? `${avgMatchScore}/100` : "—"}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Across {rfps.length} qualified RFPs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription className="text-xs font-medium text-zinc-500">
              Top Loss Driver
            </CardDescription>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent>
            <div className="truncate text-lg font-semibold tracking-tight text-zinc-900">
              {topLossDrivers[0]?.driver || "None logged"}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Flagged by Deviation Guardrails
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: 2-Column Recharts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Win vs. Loss by Industry
            </CardTitle>
            <CardDescription className="text-xs">
              Historical outcome distribution across verticals
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={Array.from(industryMap.values())}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="industry" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="won" name="Won" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="lost" name="Lost" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              Why Deals Were Lost
            </CardTitle>
            <CardDescription className="text-xs">
              Ranked loss drivers recalled from post-deal debriefs
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topLossDrivers}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="driver"
                  width={150}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Losses"
                  fill="#0f172a"
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Compact Deal Ownership Mini-Table */}
      {ownerStats.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-zinc-600" />
              Active Deals & Win Rate by Owner
            </CardTitle>
            <CardDescription className="text-xs">
              Deal Lead performance across verticals (used to recommend incoming Bid Leads)
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Deal Owner</TableHead>
                  <TableHead className="text-xs">Won</TableHead>
                  <TableHead className="text-xs">Lost</TableHead>
                  <TableHead className="text-xs">Win Rate</TableHead>
                  <TableHead className="text-xs">Strongest Vertical</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ownerStats.map((o) => (
                  <TableRow key={o.dealOwner}>
                    <TableCell className="text-xs font-medium text-zinc-900">
                      {o.dealOwner}
                    </TableCell>
                    <TableCell className="text-xs text-emerald-700 font-medium">
                      {o.won}
                    </TableCell>
                    <TableCell className="text-xs text-rose-700">
                      {o.lost}
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {o.winRate}%
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {o.strongestVertical}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Row 3: Cache-First Hindsight Learned Playbooks */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Hindsight Learned Playbooks (Mental Models)
            </h2>
            <p className="text-xs text-zinc-500">
              Cached in Firestore ({formatAge(playbooksUpdatedAt)}) · Zero LLM calls on page reload
            </p>
          </div>
          <div className="flex items-center gap-3">
            {activeWorkspace && (
              <Button
                variant="outline"
                size="sm"
                disabled={refreshingPlaybooks}
                onClick={() =>
                  refreshPlaybooksFromHindsight(
                    activeWorkspace.id,
                    activeWorkspace.memoryBankId,
                    true
                  )
                }
              >
                <RefreshCw
                  className={`mr-1.5 h-3.5 w-3.5 ${
                    refreshingPlaybooks ? "animate-spin" : ""
                  }`}
                />
                {refreshingPlaybooks ? "Refreshing..." : "Refresh Playbook"}
              </Button>
            )}
            <Link
              href="/debriefs"
              className="flex items-center gap-1 text-xs font-medium text-zinc-700 hover:text-zinc-900"
            >
              Log New Outcome <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {playbooks.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {playbooks.map((pb) => (
              <Card key={pb.id} className="border-zinc-200">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="text-[10px]">
                      {pb.industry}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <Sparkles className="h-3 w-3" />
                      {pb.evidence_count} evidence refs
                    </span>
                  </div>
                  <CardTitle className="mt-1.5 text-sm font-semibold">
                    {pb.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-zinc-600">
                    {pb.pattern_summary}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="py-6 text-center text-xs text-zinc-500">
              No Hindsight Mental Models cached yet. Click Refresh Playbook or log a deal debrief.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Uploaded Knowledge Bank Documents */}
      {docs.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <FileText className="h-4 w-4 text-zinc-600" />
              Knowledge Bank Documents ({docs.length})
            </CardTitle>
            <CardDescription className="text-xs">
              Approved proposals & reference files stored in Firestore and Hindsight Knowledge Bank
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Document</TableHead>
                  <TableHead className="text-xs">Client</TableHead>
                  <TableHead className="text-xs">Industry</TableHead>
                  <TableHead className="text-xs">Type</TableHead>
                  <TableHead className="text-xs">Freshness</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docs.map((docItem) => (
                  <TableRow key={docItem.id}>
                    <TableCell className="text-xs font-medium text-zinc-900">
                      {docItem.filename}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-600">
                      {docItem.clientName || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className="text-[10px]">
                        {docItem.industry || "General"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-600">
                      {docItem.docType}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="secondary" className="text-[10px]">
                        {docItem.freshnessTier}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent Qualified RFPs */}
      {rfps.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              Recent Qualified RFPs
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-zinc-100">
            {rfps.slice(0, 6).map((rfp) => (
              <div
                key={rfp.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-zinc-400" />
                  <div>
                    <div className="text-sm font-medium text-zinc-900">
                      {rfp.title}
                    </div>
                    <div className="text-xs text-zinc-500">
                      {rfp.clientName} · {rfp.industry} · $
                      {rfp.dealValue.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge
                    className={
                      rfp.recommendation === "BID"
                        ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                        : rfp.recommendation === "CONDITIONAL_BID"
                        ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                        : "bg-rose-100 text-rose-800 hover:bg-rose-100"
                    }
                  >
                    {rfp.recommendation} ({rfp.overallScore}/100)
                  </Badge>
                  <Link
                    href={`/proposal/${rfp.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Open Studio <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
