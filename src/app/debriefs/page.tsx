"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  CheckCircle2,
  XCircle,
  Brain,
  Loader2,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import {
  listDeals,
  saveDeal,
  saveDebrief,
  invalidateWorkspacePlaybooks,
} from "@/lib/firestore-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DealRecord } from "@/types/bidsight";

const DEFAULT_OWNERS = [
  "Darcel Schlecht",
  "Moses Frase",
  "Vicki Laflamme",
  "Zane Levy",
  "Anna Snelling",
];

export default function DebriefsPage() {
  const { activeWorkspaceId, activeWorkspace, refreshWorkspaces } =
    useWorkspace();
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [filter, setFilter] = useState<"ALL" | "WON" | "LOST">("ALL");
  const [competitorFilter, setCompetitorFilter] = useState("");
  const [open, setOpen] = useState(false);

  const [dealTitle, setDealTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [industry, setIndustry] = useState("HealthTech");
  const [dealValue, setDealValue] = useState("175000");
  const [outcome, setOutcome] = useState<"WON" | "LOST">("LOST");
  const [competitor, setCompetitor] = useState("MedCore AI");
  const [dealOwner, setDealOwner] = useState("Darcel Schlecht");
  const [leadEngineer, setLeadEngineer] = useState("Priya Nair (Principal SA)");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [pipelineResult, setPipelineResult] = useState<{
    storedMemoryText: string;
    updatedReflection: string | null;
  } | null>(null);

  const loadDeals = useCallback(async () => {
    if (!activeWorkspaceId) return;
    const list = await listDeals(activeWorkspaceId);
    setDeals(list);
  }, [activeWorkspaceId]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  const knownOwners = Array.from(
    new Set([
      ...DEFAULT_OWNERS,
      ...deals.map((d) => d.dealOwner).filter(Boolean),
    ])
  );

  const handleSubmitDebrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace) return;
    setSubmitting(true);
    setPipelineResult(null);
    try {
      const res = await fetch("/api/deals/debrief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memoryBankId: activeWorkspace.memoryBankId,
          dealTitle,
          clientName,
          industry,
          dealValue: Number(dealValue) || 100000,
          outcome,
          competitor: competitor || null,
          dealOwner,
          leadEngineer,
          notes,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const now = new Date().toISOString();
        await saveDeal({
          id: `deal-live-${crypto.randomUUID()}`,
          workspaceId: activeWorkspace.id,
          dealTitle,
          clientName,
          clientDomain: null,
          industry,
          dealValue: Number(dealValue) || 100000,
          outcome,
          winningCompetitor: competitor || null,
          primaryReasons: [
            outcome === "WON" ? "Logged Win Debrief" : "Logged Loss Debrief",
          ],
          pricingModel: "Live Debrief",
          summary: notes,
          dealOwner,
          leadEngineer,
          source: "Live Deal Debrief",
          closedAt: now,
          isSeed: false,
        });

        await saveDebrief({
          id: `debrief-live-${crypto.randomUUID()}`,
          workspaceId: activeWorkspace.id,
          dealTitle,
          clientName,
          industry,
          dealValue: Number(dealValue) || 100000,
          outcome,
          competitor: competitor || null,
          dealOwner,
          leadEngineer,
          notes,
          hindsightMemoryId: json.retainOperationId || null,
          createdAt: now,
        });

        // Invalidate cached playbooks so Overview refreshes Mental Models cleanly
        await invalidateWorkspacePlaybooks(activeWorkspace.id);
        await refreshWorkspaces();

        setPipelineResult({
          storedMemoryText: json.storedMemoryText,
          updatedReflection: json.updatedReflection,
        });
        toast.success("Debrief retained & Hindsight Mental Models refreshed");
        await loadDeals();
      } else {
        toast.error(json.error || "Failed to log debrief");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const filteredDeals = deals.filter((d) => {
    if (filter !== "ALL" && d.outcome !== filter) return false;
    if (
      competitorFilter.trim() &&
      !(d.winningCompetitor || "")
        .toLowerCase()
        .includes(competitorFilter.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Deal Outcomes & Live Learning
          </h1>
          <p className="text-sm text-zinc-500">
            Every logged Win or Loss retains an experience into Hindsight, tracks Deal Ownership, and updates Playbook Mental Models.
          </p>
        </div>

        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Log Deal Outcome
        </Button>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Log Deal Win / Loss Debrief</DialogTitle>
              <DialogDescription>
                Triggers Hindsight closed-loop learning: Retain Experience → Consolidate Observations → Refresh Mental Models.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmitDebrief} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Deal Title</label>
                  <Input
                    required
                    value={dealTitle}
                    onChange={(e) => setDealTitle(e.target.value)}
                    placeholder="e.g. Regional EHR Sync"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Client Name</label>
                  <Input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Horizon Health"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Industry</label>
                  <Input
                    required
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Value ($)</label>
                  <Input
                    type="number"
                    required
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Outcome</label>
                  <select
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value as "WON" | "LOST")}
                    className="h-9 w-full rounded-md border border-zinc-200 bg-white px-2.5 text-xs"
                  >
                    <option value="LOST">LOST</option>
                    <option value="WON">WON</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Deal Owner (Sales Lead)
                  </label>
                  <select
                    value={dealOwner}
                    onChange={(e) => setDealOwner(e.target.value)}
                    className="h-9 w-full rounded-md border border-zinc-200 bg-white px-2.5 text-xs"
                  >
                    {knownOwners.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Lead Solutions Architect
                  </label>
                  <Input
                    value={leadEngineer}
                    onChange={(e) => setLeadEngineer(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  Competitor (if any)
                </label>
                <Input
                  value={competitor}
                  onChange={(e) => setCompetitor(e.target.value)}
                  placeholder="e.g. MedCore AI or Vanguard Systems"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium">
                  What happened? (Exact client feedback & objections)
                </label>
                <Textarea
                  required
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Lost HealthTech bid to MedCore AI because they guaranteed HIPAA BAA signing within 48 hours."
                  className="text-xs"
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Retaining Experience & Refreshing Mental Models...
                  </>
                ) : (
                  <>
                    <Brain className="mr-1.5 h-3.5 w-3.5" />
                    Retain into Hindsight Memory
                  </>
                )}
              </Button>
            </form>

            {pipelineResult && (
              <div className="mt-3 space-y-2 rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  3-Step Learning Pipeline Complete
                </div>
                <div className="text-[11px] text-emerald-800">
                  1. Retained Experience ✓ → 2. Updated Observations ✓ → 3. Refreshed Mental Models ✓
                </div>
                <p className="rounded bg-white/80 p-2 text-[11px] text-zinc-700">
                  <strong>Stored Memory:</strong> {pipelineResult.storedMemoryText}
                </p>
                {pipelineResult.updatedReflection && (
                  <p className="rounded bg-white/80 p-2 text-[11px] text-zinc-700">
                    <strong>Updated Playbook Rule:</strong>{" "}
                    {pipelineResult.updatedReflection}
                  </p>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {(["ALL", "WON", "LOST"] as const).map((f) => (
            <Button
              key={f}
              variant={filter === f ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(f)}
            >
              {f === "ALL" ? `All (${deals.length})` : f}
            </Button>
          ))}
        </div>
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
          <Input
            value={competitorFilter}
            onChange={(e) => setCompetitorFilter(e.target.value)}
            placeholder="Filter by competitor..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Deals Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Historical & Live Deal Outcomes
          </CardTitle>
          <CardDescription className="text-xs">
            Chronological deal ledger synced with Firestore & Hindsight Memory Bank
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Deal / Client</TableHead>
                <TableHead className="text-xs">Owner</TableHead>
                <TableHead className="text-xs">Industry</TableHead>
                <TableHead className="text-xs">Value</TableHead>
                <TableHead className="text-xs">Outcome</TableHead>
                <TableHead className="text-xs">Competitor</TableHead>
                <TableHead className="text-xs">Summary & Debrief</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDeals.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="text-xs">
                    <div className="font-medium text-zinc-900">{d.dealTitle}</div>
                    <div className="text-zinc-500">{d.clientName}</div>
                  </TableCell>
                  <TableCell className="text-xs">
                    <div className="font-medium text-zinc-800">{d.dealOwner}</div>
                    <div className="text-[10px] text-zinc-400">{d.leadEngineer}</div>
                  </TableCell>
                  <TableCell className="text-xs">
                    <Badge variant="outline" className="text-[10px]">
                      {d.industry}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    ${d.dealValue.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-xs">
                    {d.outcome === "WON" ? (
                      <Badge className="gap-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                        <CheckCircle2 className="h-3 w-3" /> WON
                      </Badge>
                    ) : (
                      <Badge className="gap-1 bg-rose-100 text-rose-800 hover:bg-rose-100">
                        <XCircle className="h-3 w-3" /> LOST
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-zinc-600">
                    {d.winningCompetitor || "—"}
                  </TableCell>
                  <TableCell className="max-w-md text-xs text-zinc-600">
                    {d.summary}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
