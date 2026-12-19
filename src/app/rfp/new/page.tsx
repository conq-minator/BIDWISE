"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
} from "recharts";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Globe,
  Brain,
  Swords,
  ArrowRight,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import { DEMO_RFPS } from "@/lib/seed-data";
import { listDeals, saveRfp } from "@/lib/firestore-service";
import { extractDroppedFiles } from "@/lib/drop-files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { MatchScoreBreakdown, ParsedRfpRequirement } from "@/types/bidsight";

interface AnalyzeResult {
  rfpId: string;
  matchScore: MatchScoreBreakdown;
  parsedRequirements: ParsedRfpRequirement[];
  trace: string[];
}

export default function NewRfpPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();

  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientDomain, setClientDomain] = useState("");
  const [industry, setIndustry] = useState("FinTech");
  const [dealValue, setDealValue] = useState("180000");
  const [knownCompetitor, setKnownCompetitor] = useState("");
  const [rawText, setRawText] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalyzeResult | null>(null);

  const loadDemoRfp = useCallback((demoId: string, silent = false) => {
    const demo = DEMO_RFPS.find((d) => d.id === demoId);
    if (!demo) return;
    setTitle(demo.title);
    setClientName(demo.clientName);
    setClientDomain(demo.clientDomain);
    setIndustry(demo.industry);
    setDealValue(String(demo.dealValue));
    setKnownCompetitor(demo.knownCompetitor);
    setRawText(demo.rawText);
    setResult(null);
    if (!silent) toast.info(`Loaded ${demo.label}`);
  }, []);

  useEffect(() => {
    const demoParam = searchParams.get("demo");
    if (demoParam) {
      loadDemoRfp(demoParam, true);
    }
  }, [searchParams, loadDemoRfp]);

  useEffect(() => {
    const preventWindowDrop = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", preventWindowDrop);
    window.addEventListener("drop", preventWindowDrop);
    return () => {
      window.removeEventListener("dragover", preventWindowDrop);
      window.removeEventListener("drop", preventWindowDrop);
    };
  }, []);

  const [draggingRfpFile, setDraggingRfpFile] = useState(false);

  const processRfpFile = async (file: File) => {
    const form = new FormData();
    form.append("files", file);
    try {
      const res = await fetch("/api/ingest/files/preview", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (data.ok && data.previews?.[0]) {
        const p = data.previews[0];
        setRawText(p.text || "");
        if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
        if (p.clientName && p.clientName !== "Unknown Client") {
          setClientName(p.clientName);
        }
        if (p.industry) setIndustry(p.industry);
        toast.success(`Extracted text from ${file.name}`);
      } else {
        toast.error(data.error || "Could not parse file");
      }
    } catch {
      toast.error("File upload failed");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processRfpFile(file);
    e.target.value = "";
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !clientName || !rawText || !activeWorkspace) {
      toast.error("Provide RFP title, client name, RFP text, and an active workspace.");
      return;
    }

    setAnalyzing(true);
    setResult(null);
    try {
      const wsDeals = await listDeals(activeWorkspace.id);
      const ownerCounts = new Map<string, { won: number; lost: number; industries: Set<string> }>();
      for (const d of wsDeals) {
        const cur = ownerCounts.get(d.dealOwner) || {
          won: 0,
          lost: 0,
          industries: new Set<string>(),
        };
        if (d.outcome === "WON") cur.won++;
        else cur.lost++;
        if (d.outcome === "WON") cur.industries.add(d.industry);
        ownerCounts.set(d.dealOwner, cur);
      }
      const ownerSummary = Array.from(ownerCounts.entries())
        .map(
          ([name, s]) =>
            `${name}: ${s.won}W-${s.lost}L (${Math.round(
              (s.won / Math.max(1, s.won + s.lost)) * 100
            )}% win rate, wins in: ${Array.from(s.industries).join(", ")})`
        )
        .join("\n");

      const res = await fetch("/api/rfp/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          workspaceName: activeWorkspace.name,
          offerings: activeWorkspace.offerings,
          typicalDealRange: activeWorkspace.typicalDealRange,
          memoryBankId: activeWorkspace.memoryBankId,
          title,
          clientName,
          clientDomain: clientDomain || null,
          industry,
          dealValue: Number(dealValue) || 100000,
          knownCompetitor: knownCompetitor || null,
          rawText,
          ownerSummary,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const matchScore = json.matchScore as MatchScoreBreakdown;
        await saveRfp({
          id: json.rfpId,
          workspaceId: activeWorkspaceId,
          title,
          clientName,
          clientDomain: clientDomain || null,
          industry,
          dealValue: Number(dealValue) || 100000,
          knownCompetitor: knownCompetitor || null,
          dealOwner: matchScore.recommended_bid_lead?.dealOwner || "Unassigned",
          leadEngineer:
            matchScore.recommended_bid_lead?.leadEngineer || "Solutions Architect",
          rawText,
          parsedRequirements: json.parsedRequirements,
          matchScore,
          overallScore: Math.round(matchScore.overall_score),
          recommendation: matchScore.recommendation,
          createdAt: new Date().toISOString(),
        });
        setResult(json);
        toast.success("RFP qualification complete & saved to Firestore");
      } else {
        toast.error(json.error || "Analysis failed");
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const radarData = result
    ? [
        { axis: "Technical", score: result.matchScore.axes.technical_fit.score },
        { axis: "Pricing", score: result.matchScore.axes.pricing_alignment.score },
        { axis: "Past Wins", score: result.matchScore.axes.past_win_similarity.score },
        { axis: "Risk Cov.", score: result.matchScore.axes.risk_coverage.score },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            New RFP Intake & Go / No-Go Qualification
          </h1>
          <p className="text-sm text-zinc-500">
            Qualify opportunity fit against Hindsight deal memory and live company research before drafting.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {DEMO_RFPS.map((demo) => (
            <Button
              key={demo.id}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadDemoRfp(demo.id)}
            >
              {demo.id === "demo-rfp-a"
                ? "Load Demo RFP A (Bid)"
                : "Load Demo RFP B (No-Bid)"}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Intake Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-sm font-semibold">
              RFP Details & Document
            </CardTitle>
            <CardDescription className="text-xs">
              Upload a PDF/DOCX/MD or paste RFP requirements below
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAnalyze} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Upload RFP File (Optional)
                </label>
                <div
                  className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed px-3 py-2.5 text-xs text-zinc-600 transition-colors ${
                    draggingRfpFile
                      ? "border-emerald-500 bg-emerald-50/70"
                      : "border-zinc-300 bg-zinc-50 hover:bg-zinc-100"
                  }`}
                >
                  <Upload className="pointer-events-none h-3.5 w-3.5" />
                  <span className="pointer-events-none">
                    {draggingRfpFile ? "Release to extract RFP" : "Drop or select .pdf, .docx, .md, or .txt"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.md,.txt"
                    aria-label="Upload RFP document"
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                    onChange={handleFileUpload}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                      setDraggingRfpFile(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                      setDraggingRfpFile(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingRfpFile(false);
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingRfpFile(false);
                      const dropped = await extractDroppedFiles(e.dataTransfer);
                      const file = dropped[0];
                      if (file) {
                        await processRfpFile(file);
                      } else {
                        toast.error("No readable RFP file found in drop");
                      }
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  RFP Title
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Real-Time Commercial Payment Gateway"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Client Name
                  </label>
                  <Input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Meridian Bank"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Client Domain
                  </label>
                  <Input
                    value={clientDomain}
                    onChange={(e) => setClientDomain(e.target.value)}
                    placeholder="e.g. meridianbank.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Industry
                  </label>
                  <Input
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="FinTech"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Est. Value ($)
                  </label>
                  <Input
                    type="number"
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Competitor
                  </label>
                  <Input
                    value={knownCompetitor}
                    onChange={(e) => setKnownCompetitor(e.target.value)}
                    placeholder="Vanguard Systems"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  RFP Text / Requirements
                </label>
                <Textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Paste the RFP scope, technical requirements, commercial terms, and deadlines..."
                  className="text-xs"
                />
              </div>

              <Button type="submit" className="w-full" disabled={analyzing}>
                <Sparkles className="mr-1.5 h-4 w-4" />
                {analyzing
                  ? "Running Hindsight Recall + Research..."
                  : "Analyze Fit with Hindsight"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right Column: Qualification Results */}
        <div className="space-y-4 lg:col-span-7">
          {analyzing && (
            <Card className="border-zinc-300 bg-white">
              <CardContent className="space-y-2 py-6">
                <div className="flex items-center gap-2 text-sm font-medium text-zinc-900">
                  <span className="h-2 w-2 animate-ping rounded-full bg-emerald-500" />
                  Executing Qualification Pipeline...
                </div>
                <p className="text-xs text-zinc-500">
                  1. Parsing RFP requirements → 2. Recalling Hindsight experiences & rep win rates → 3. Running live company research (browser_search) → 4. Scoring 4-axis Match Score & Recommended Bid Lead
                </p>
              </CardContent>
            </Card>
          )}

          {!analyzing && !result && (
            <Card className="border-dashed">
              <CardContent className="flex h-80 flex-col items-center justify-center text-center">
                <Brain className="mb-3 h-8 w-8 text-zinc-300" />
                <p className="text-sm font-medium text-zinc-700">
                  Ready to Qualify an RFP
                </p>
                <p className="mt-1 max-w-sm text-xs text-zinc-500">
                  Load Demo RFP A or Demo RFP B above, or paste your own RFP to see the 4-axis Match Score, Recommended Bid Lead, Competitor Warnings, and Client Dossier.
                </p>
              </CardContent>
            </Card>
          )}

          {result && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {result.trace.map((step, i) => (
                  <Badge key={i} variant="secondary" className="text-[11px] font-normal">
                    {step}
                  </Badge>
                ))}
              </div>

              {/* Verdict Banner */}
              <Card
                className={
                  result.matchScore.recommendation === "BID"
                    ? "border-emerald-300 bg-emerald-50/70"
                    : result.matchScore.recommendation === "CONDITIONAL_BID"
                    ? "border-amber-300 bg-amber-50/70"
                    : "border-rose-300 bg-rose-50/70"
                }
              >
                <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex items-center gap-3">
                    {result.matchScore.recommendation === "BID" ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    ) : result.matchScore.recommendation === "CONDITIONAL_BID" ? (
                      <AlertTriangle className="h-6 w-6 text-amber-600" />
                    ) : (
                      <XCircle className="h-6 w-6 text-rose-600" />
                    )}
                    <div>
                      <div className="text-sm font-bold tracking-tight text-zinc-900">
                        RECOMMENDED:{" "}
                        {result.matchScore.recommendation.replace("_", "-")}
                      </div>
                      <div className="text-xs text-zinc-600">
                        Composite Match Score: {result.matchScore.overall_score}/100
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => router.push(`/proposal/${result.rfpId}`)}
                  >
                    Open in Proposal Studio
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>

              {/* Recommended Bid Lead Card */}
              {result.matchScore.recommended_bid_lead && (
                <Card className="border-zinc-200 bg-white">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
                        <UserCheck className="h-4 w-4 text-emerald-600" />
                        Recommended Bid Lead (Hindsight Ownership Match)
                      </CardTitle>
                      <Badge variant="secondary" className="text-[10px]">
                        {result.matchScore.recommended_bid_lead.winRateInVertical}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-1 text-xs">
                    <div className="flex flex-wrap gap-4 font-medium text-zinc-900">
                      <span>
                        Deal Owner:{" "}
                        <strong>
                          {result.matchScore.recommended_bid_lead.dealOwner}
                        </strong>
                      </span>
                      <span>
                        Lead SA:{" "}
                        <strong>
                          {result.matchScore.recommended_bid_lead.leadEngineer}
                        </strong>
                      </span>
                    </div>
                    <p className="text-zinc-600">
                      {result.matchScore.recommended_bid_lead.rationale}
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* 4-Axis Radar & Bars */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">
                    4-Axis Match Score Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="axis" tick={{ fontSize: 11 }} />
                        <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <Radar
                          dataKey="score"
                          stroke="#0f172a"
                          fill="#0f172a"
                          fillOpacity={0.2}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-3">
                    {(
                      [
                        ["Technical Fit", result.matchScore.axes.technical_fit],
                        ["Pricing Alignment", result.matchScore.axes.pricing_alignment],
                        ["Past Win Similarity", result.matchScore.axes.past_win_similarity],
                        ["Risk Coverage", result.matchScore.axes.risk_coverage],
                      ] as const
                    ).map(([label, axis]) => (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span>{label}</span>
                          <span>{axis.score}/100</span>
                        </div>
                        <Progress value={axis.score} className="h-1.5" />
                        <p className="text-[11px] text-zinc-500">{axis.rationale}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Client Dossier & Competitor Warning */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-semibold">
                        Client Dossier
                      </CardTitle>
                      <Badge variant="outline" className="text-[10px]">
                        {result.matchScore.client_dossier.source ===
                        "HINDSIGHT_HISTORY" ? (
                          <span className="flex items-center gap-1">
                            <Brain className="h-3 w-3" /> From Hindsight Memory
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Globe className="h-3 w-3" /> Live Public Web Research
                          </span>
                        )}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-zinc-600">
                    <p>{result.matchScore.client_dossier.summary}</p>
                    {result.matchScore.client_dossier.sources &&
                      result.matchScore.client_dossier.sources.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="font-medium text-zinc-700">Sources:</div>
                          {result.matchScore.client_dossier.sources.map((s, idx) => (
                            <a
                              key={idx}
                              href={s.url}
                              target="_blank"
                              rel="noreferrer"
                              className="block truncate text-[11px] text-blue-600 hover:underline"
                            >
                              {s.title || s.url}
                            </a>
                          ))}
                        </div>
                      )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
                      <Swords className="h-4 w-4 text-amber-600" />
                      Competitor Gap Warnings
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {result.matchScore.competitor_warnings.length === 0 ? (
                      <p className="text-zinc-500">
                        No historical competitor loss patterns triggered.
                      </p>
                    ) : (
                      result.matchScore.competitor_warnings.map((cw, idx) => (
                        <div
                          key={idx}
                          className="rounded-md border border-amber-200 bg-amber-50/50 p-2.5"
                        >
                          <div className="font-semibold text-amber-950">
                            {cw.competitor}
                          </div>
                          <div className="mt-1 text-amber-900">
                            <strong>Past Loss Pattern:</strong> {cw.past_loss_pattern}
                          </div>
                          <div className="mt-1 text-emerald-800">
                            <strong>Counter-Position:</strong> {cw.recommended_counter}
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
