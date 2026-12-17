"use client";

import React, { useEffect, useState, useCallback } from "react";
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
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PlaybookCard } from "@/types/bidsight";

interface OverviewData {
  kpis: {
    totalDeals: number;
    wonDeals: number;
    winRate: number;
    avgMatchScore: number;
    playbooksCount: number;
    topLossDriver: string;
    docsCount: number;
  };
  industryBreakdown: Array<{ industry: string; won: number; lost: number }>;
  topLossDrivers: Array<{ driver: string; count: number }>;
  playbooks: PlaybookCard[];
  recentRfps: Array<{
    id: string;
    title: string;
    clientName: string;
    industry: string;
    dealValue: number;
    overallScore: number;
    recommendation: string;
    createdAt: string;
  }>;
}

export default function DashboardPage() {
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/dashboard/overview?workspaceId=${encodeURIComponent(
          activeWorkspaceId
        )}`
      );
      const json = await res.json();
      if (json.ok) {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(
          `Seeded ${json.totalSeedDeals} deals${
            json.hindsightSynced ? " & synced to Hindsight Cloud" : " (SQLite)"
          }`
        );
        await loadOverview();
      } else {
        toast.error(json.error || "Seed failed");
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Proposal Intelligence Overview
          </h1>
          <p className="text-sm text-zinc-500">
            {activeWorkspace?.name || "Workspace"} · Compounding win/loss memory
            across {data?.kpis.totalDeals ?? 0} deals and{" "}
            {data?.kpis.docsCount ?? 0} Knowledge Bank documents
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
              {seeding
                ? "Seeding Hindsight..."
                : data?.kpis.totalDeals === 0
                ? "Seed Demo Workspace"
                : "Re-sync Demo Seed"}
            </Button>
          )}
          <Link href="/rfp/new" className={buttonVariants({ size: "sm" })}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Analyze New RFP
          </Link>
        </div>
      </div>

      {/* Empty state prompt for fresh demo */}
      {!loading && data?.kpis.totalDeals === 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-amber-950">
                No historical deals loaded in this workspace yet.
              </p>
              <p className="text-xs text-amber-800">
                {activeWorkspace?.isDemo
                  ? "Click Seed Demo Workspace to populate 18 historical deals and Knowledge Bank proposals."
                  : "Complete Company Onboarding to upload your past proposals or CRM CSV."}
              </p>
            </div>
            {activeWorkspace?.isDemo ? (
              <Button size="sm" onClick={handleSeed} disabled={seeding}>
                {seeding ? "Seeding..." : "Seed Demo Workspace"}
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
              {data?.kpis.winRate ?? 0}%
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {data?.kpis.wonDeals ?? 0} won out of {data?.kpis.totalDeals ?? 0}{" "}
              deals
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
              {data?.kpis.playbooksCount ?? 0}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Hindsight Mental Models active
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
              {data?.kpis.avgMatchScore ? `${data.kpis.avgMatchScore}/100` : "—"}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Across {data?.recentRfps.length ?? 0} qualified RFPs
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
              {data?.kpis.topLossDriver || "—"}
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
              <BarChart data={data?.industryBreakdown || []}>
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
                data={data?.topLossDrivers || []}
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

      {/* Row 3: Hindsight Learned Playbooks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Hindsight Learned Playbooks (Mental Models)
            </h2>
            <p className="text-xs text-zinc-500">
              Synthesized directly from Hindsight Cloud and updated on every new debrief
            </p>
          </div>
          <Link
            href="/debriefs"
            className="flex items-center gap-1 text-xs font-medium text-zinc-700 hover:text-zinc-900"
          >
            Log New Outcome <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {data?.playbooks && data.playbooks.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {data.playbooks.map((pb) => (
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
              No Hindsight Mental Models synthesized yet. Seed the demo workspace or
              log a deal debrief with Hindsight Cloud connected.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recent Qualified RFPs */}
      {data?.recentRfps && data.recentRfps.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              Recent Qualified RFPs
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-zinc-100">
            {data.recentRfps.map((rfp) => (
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
