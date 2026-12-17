"use client";

import React, { useEffect, useState, useCallback, use } from "react";
import {
  Brain,
  Cpu,
  ShieldAlert,
  CheckCircle2,
  Download,
  RefreshCw,
  BookOpen,
  Search,
  Sparkles,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type {
  DeviationAlert,
  ProposalSection,
  RecalledMemoryItem,
} from "@/types/bidsight";

interface DraftPayload {
  id: string;
  sections: ProposalSection[];
  recalledMemories: RecalledMemoryItem[];
  trace: string[];
  alerts: DeviationAlert[];
}

export default function ProposalStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rfpId } = use(params);
  const { activeWorkspaceId } = useWorkspace();

  const [mode, setMode] = useState<"hindsight" | "stateless">("hindsight");
  const [rfp, setRfp] = useState<{
    id: string;
    title: string;
    clientName: string;
    industry: string;
    dealValue: number;
    recommendation: string;
    overallScore: number;
  } | null>(null);

  const [hindsightDraft, setHindsightDraft] = useState<DraftPayload | null>(null);
  const [statelessDraft, setStatelessDraft] = useState<DraftPayload | null>(null);
  const [generating, setGenerating] = useState(false);
  const [auditingSection, setAuditingSection] = useState<string | null>(null);

  const [memoryQuery, setMemoryQuery] = useState("");
  const [inspectedMemories, setInspectedMemories] = useState<RecalledMemoryItem[]>([]);
  const [inspecting, setInspecting] = useState(false);

  const loadProposal = useCallback(async () => {
    const res = await fetch(`/api/proposal/${rfpId}`);
    const json = await res.json();
    if (json.ok) {
      setRfp(json.rfp);
      setHindsightDraft(json.hindsightDraft);
      setStatelessDraft(json.statelessDraft);
      if (json.hindsightDraft?.recalledMemories) {
        setInspectedMemories(json.hindsightDraft.recalledMemories);
      }
      return json;
    }
    return null;
  }, [rfpId]);

  const generateDraft = useCallback(
    async (targetMode: "hindsight" | "stateless", forceRegenerate = false) => {
      setGenerating(true);
      try {
        const res = await fetch("/api/proposal/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rfpId,
            mode: targetMode,
            forceRegenerate,
          }),
        });
        const json = await res.json();
        if (json.ok) {
          const payload: DraftPayload = {
            id: json.draftId,
            sections: json.sections,
            recalledMemories: json.recalledMemories || [],
            trace: json.trace || [],
            alerts: json.alerts || [],
          };
          if (targetMode === "hindsight") {
            setHindsightDraft(payload);
            setInspectedMemories(payload.recalledMemories);
          } else {
            setStatelessDraft(payload);
          }
          if (!json.cached) {
            toast.success(
              targetMode === "hindsight"
                ? "Generated grounded proposal with Hindsight Memory"
                : "Generated generic stateless LLM baseline"
            );
          }
        } else {
          toast.error(json.error || "Generation failed");
        }
      } finally {
        setGenerating(false);
      }
    },
    [rfpId]
  );

  useEffect(() => {
    loadProposal().then((data) => {
      if (data && !data.hindsightDraft) {
        generateDraft("hindsight", false);
      }
    });
  }, [loadProposal, generateDraft]);

  const handleModeSwitch = async (nextMode: "hindsight" | "stateless") => {
    setMode(nextMode);
    if (nextMode === "stateless" && !statelessDraft) {
      await generateDraft("stateless", false);
    } else if (nextMode === "hindsight" && !hindsightDraft) {
      await generateDraft("hindsight", false);
    }
  };

  const activeDraft = mode === "hindsight" ? hindsightDraft : statelessDraft;

  const handleSectionEdit = (sectionId: string, newContent: string) => {
    if (!activeDraft) return;
    const updated = activeDraft.sections.map((s) =>
      s.section_id === sectionId ? { ...s, content_markdown: newContent } : s
    );
    if (mode === "hindsight") {
      setHindsightDraft({ ...activeDraft, sections: updated });
    } else {
      setStatelessDraft({ ...activeDraft, sections: updated });
    }
  };

  const handleRunDeviationAudit = async (sectionId: string, content: string) => {
    setAuditingSection(sectionId);
    try {
      const res = await fetch("/api/proposal/check-deviation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rfpId,
          sectionId,
          editedContent: content,
        }),
      });
      const json = await res.json();
      if (json.ok && hindsightDraft) {
        setHindsightDraft({ ...hindsightDraft, alerts: json.alerts });
        toast.success("Deviation audit updated");
      }
    } finally {
      setAuditingSection(null);
    }
  };

  const handleApplyFix = async (alert: DeviationAlert) => {
    if (!hindsightDraft) return;
    const targetSection = hindsightDraft.sections.find(
      (s) => s.section_id === alert.section_id
    );
    if (!targetSection) return;

    const updatedContent = `${targetSection.content_markdown.trim()}\n\n${alert.suggested_fix}`;
    const updatedSections = hindsightDraft.sections.map((s) =>
      s.section_id === alert.section_id
        ? { ...s, content_markdown: updatedContent }
        : s
    );

    setHindsightDraft({
      ...hindsightDraft,
      sections: updatedSections,
      alerts: hindsightDraft.alerts.map((a) =>
        a.id === alert.id ? { ...a, resolved: true } : a
      ),
    });

    await fetch("/api/proposal/check-deviation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rfpId,
        sectionId: alert.section_id,
        editedContent: updatedContent,
        resolveAlertId: alert.id,
      }),
    });

    toast.success(`Applied Hindsight fix: ${alert.issue_title}`);
  };

  const handleInspectMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryQuery.trim()) return;
    setInspecting(true);
    try {
      const res = await fetch(
        `/api/memory/inspect?workspaceId=${encodeURIComponent(
          activeWorkspaceId
        )}&query=${encodeURIComponent(memoryQuery)}`
      );
      const json = await res.json();
      if (json.ok) {
        setInspectedMemories(json.memories);
      }
    } finally {
      setInspecting(false);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-zinc-50">
      {/* Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-semibold text-zinc-900">
              {rfp?.title || "Proposal Studio"}
            </h1>
            {rfp && (
              <Badge variant="outline" className="text-[11px]">
                {rfp.clientName} · {rfp.industry}
              </Badge>
            )}
          </div>
          {activeDraft?.trace && activeDraft.trace.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {activeDraft.trace.map((t, i) => (
                <span
                  key={i}
                  className="inline-flex items-center rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Toggle: Stateless LLM vs Hindsight Memory */}
          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5">
            <button
              type="button"
              onClick={() => handleModeSwitch("stateless")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                mode === "stateless"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              )}
            >
              <Cpu className="h-3.5 w-3.5" />
              Stateless LLM
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("hindsight")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
                mode === "hindsight"
                  ? "bg-zinc-900 text-white shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              )}
            >
              <Brain className="h-3.5 w-3.5" />
              Hindsight Memory
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => generateDraft(mode, true)}
            disabled={generating}
          >
            <RefreshCw
              className={cn("mr-1.5 h-3.5 w-3.5", generating && "animate-spin")}
            />
            {generating ? "Generating..." : "Regenerate"}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={!hindsightDraft}
              className={buttonVariants({ size: "sm" })}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export Proposal
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = `/api/proposal/${rfpId}/export?clean=true&format=docx`;
                }}
              >
                Word (.docx) — Clean Client Copy
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = `/api/proposal/${rfpId}/export?clean=false&format=docx`;
                }}
              >
                Word (.docx) — Internal Review Copy
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = `/api/proposal/${rfpId}/export?format=md`;
                }}
              >
                Markdown (.md)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Split-Screen Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Pane (62%): Proposal Editor */}
        <div className="w-[62%] space-y-5 overflow-y-auto border-r border-zinc-200 p-6">
          {generating && !activeDraft && (
            <Card>
              <CardContent className="flex items-center gap-3 py-8 text-sm text-zinc-600">
                <Sparkles className="h-5 w-5 animate-pulse text-zinc-900" />
                <span>
                  {mode === "hindsight"
                    ? "Recalling Hindsight memories, verifying Knowledge Bank passages, and auditing deviations..."
                    : "Generating generic stateless baseline..."}
                </span>
              </CardContent>
            </Card>
          )}

          {mode === "stateless" && statelessDraft && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <strong>Stateless Baseline Mode:</strong> This draft was generated with zero institutional memory—no past win/loss debriefs, no Knowledge Bank citations, and no Deviation Guardrails. Toggle back to <strong>Hindsight Memory</strong> to compare.
            </div>
          )}

          {activeDraft?.sections.map((section) => {
            const sectionAlerts =
              mode === "hindsight"
                ? activeDraft.alerts.filter((a) => a.section_id === section.section_id)
                : [];

            return (
              <Card key={section.section_id} className="border-zinc-200">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-semibold text-zinc-900">
                    {section.title}
                  </CardTitle>
                  {mode === "hindsight" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={auditingSection === section.section_id}
                      onClick={() =>
                        handleRunDeviationAudit(
                          section.section_id,
                          section.content_markdown
                        )
                      }
                    >
                      {auditingSection === section.section_id
                        ? "Auditing..."
                        : "Run Deviation Audit"}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    rows={8}
                    value={section.content_markdown}
                    onChange={(e) =>
                      handleSectionEdit(section.section_id, e.target.value)
                    }
                    className="font-mono text-xs leading-relaxed text-zinc-800"
                  />

                  {/* Source Citation Pills */}
                  {mode === "hindsight" && section.citations.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-zinc-500">
                        Sources:
                      </span>
                      {section.citations.map((cit, idx) => (
                        <Badge
                          key={idx}
                          variant="secondary"
                          className="gap-1 text-[10px] font-normal"
                          title={cit.excerpt}
                        >
                          <FileText className="h-3 w-3 text-emerald-600" />
                          Knowledge Bank: {cit.source_doc}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Deviation Alert Cards */}
                  {sectionAlerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={cn(
                        "rounded-md border p-3 text-xs",
                        alert.resolved
                          ? "border-emerald-200 bg-emerald-50/50"
                          : alert.severity === "HIGH"
                          ? "border-rose-300 bg-rose-50/60"
                          : "border-amber-300 bg-amber-50/60"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {alert.resolved ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <ShieldAlert
                              className={cn(
                                "h-4 w-4",
                                alert.severity === "HIGH"
                                  ? "text-rose-600"
                                  : "text-amber-600"
                              )}
                            />
                          )}
                          <span>
                            {alert.resolved ? "RESOLVED: " : `[${alert.severity}] `}
                            {alert.issue_title}
                          </span>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {alert.memory_type}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-zinc-700">{alert.explanation}</p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        <strong>Historical Proof:</strong> {alert.historical_proof}
                      </p>
                      {!alert.resolved && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-200/70 pt-2">
                          <span className="truncate text-[11px] italic text-zinc-600">
                            Fix: {alert.suggested_fix.slice(0, 90)}...
                          </span>
                          <Button
                            size="sm"
                            className="h-7 shrink-0 text-xs"
                            onClick={() => handleApplyFix(alert)}
                          >
                            Apply Hindsight Fix
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Right Pane (38%): Hindsight Memory Inspector */}
        <div
          className={cn(
            "w-[38%] overflow-y-auto bg-white p-5 transition-opacity",
            mode === "stateless" && "opacity-45"
          )}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                <BookOpen className="h-4 w-4" />
                Hindsight Memory Inspector
              </h2>
              <p className="text-xs text-zinc-500">
                {mode === "stateless"
                  ? "Memory Disabled — Generic zero-shot generation"
                  : "Live TEMPR recall & Knowledge Bank provenance"}
              </p>
            </div>
          </div>

          {mode === "stateless" ? (
            <div className="rounded-md border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500">
              Memory Inspector is offline in Stateless LLM mode. Switch to{" "}
              <strong>Hindsight Memory</strong> to inspect recalled Experiences,
              Observations, and Mental Models.
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={handleInspectMemory} className="flex gap-2">
                <Input
                  value={memoryQuery}
                  onChange={(e) => setMemoryQuery(e.target.value)}
                  placeholder="Query Hindsight memory (e.g. Vanguard, HIPAA)..."
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="h-8"
                  disabled={inspecting}
                >
                  <Search className="h-3.5 w-3.5" />
                </Button>
              </form>

              <div className="space-y-2.5">
                {inspectedMemories.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No memories recalled yet.
                  </p>
                ) : (
                  inspectedMemories.map((mem) => (
                    <div
                      key={mem.id}
                      className="rounded-md border border-zinc-200 bg-zinc-50/70 p-3 text-xs"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="text-[10px]">
                          {mem.type}
                        </Badge>
                        <span className="text-[10px] text-zinc-400">
                          {mem.timestamp ? mem.timestamp.slice(0, 10) : "Recent"}
                        </span>
                      </div>
                      <p className="leading-relaxed text-zinc-700">{mem.text}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <Progress
                          value={Math.round(mem.score * 100)}
                          className="h-1 flex-1"
                        />
                        <span className="text-[10px] font-medium text-zinc-500">
                          {Math.round(mem.score * 100)}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
