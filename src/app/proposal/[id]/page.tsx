"use client";

import React, { useEffect, useState, useCallback, use, useRef } from "react";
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
  Clock,
  Pencil,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import { getRfp, getDraft, saveDraft } from "@/lib/firestore-service";
import { MarkdownView } from "@/components/markdown-view";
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
  DraftRecord,
  RecalledMemoryItem,
  RfpRecord,
} from "@/types/bidsight";

function formatRelative(iso: string | undefined): string {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  return `${Math.round(mins / 60)}h ago`;
}

export default function ProposalStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rfpId } = use(params);
  const { activeWorkspace } = useWorkspace();

  const [mode, setMode] = useState<"hindsight" | "stateless">("hindsight");
  const [rfp, setRfp] = useState<RfpRecord | null>(null);
  const [hindsightDraft, setHindsightDraft] = useState<DraftRecord | null>(null);
  const [statelessDraft, setStatelessDraft] = useState<DraftRecord | null>(null);
  const [generating, setGenerating] = useState(false);
  const [auditingSection, setAuditingSection] = useState<string | null>(null);
  const [editingSections, setEditingSections] = useState<Record<string, boolean>>({});

  const [memoryQuery, setMemoryQuery] = useState("");
  const [inspectedMemories, setInspectedMemories] = useState<RecalledMemoryItem[]>([]);
  const [inspecting, setInspecting] = useState(false);

  // Strict Mode in-flight guard so double-effects never call Groq twice
  const inflightGenRef = useRef<Set<string>>(new Set());

  const generateDraft = useCallback(
    async (
      rfpRecord: RfpRecord,
      targetMode: "hindsight" | "stateless",
      forceRegenerate = false
    ) => {
      if (!activeWorkspace) return;
      const key = `${rfpRecord.id}:${targetMode}`;
      if (!forceRegenerate && inflightGenRef.current.has(key)) return;
      inflightGenRef.current.add(key);
      setGenerating(true);

      try {
        const res = await fetch("/api/proposal/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: targetMode,
            rfp: rfpRecord,
            workspace: {
              id: activeWorkspace.id,
              name: activeWorkspace.name,
              proposalVoice: activeWorkspace.proposalVoice,
              memoryBankId: activeWorkspace.memoryBankId,
              knowledgeBankId: activeWorkspace.knowledgeBankId,
            },
          }),
        });
        const json = await res.json();
        if (json.ok && json.draft) {
          const draft = json.draft as DraftRecord;
          await saveDraft(draft);
          if (targetMode === "hindsight") {
            setHindsightDraft(draft);
            setInspectedMemories(draft.recalledMemories || []);
          } else {
            setStatelessDraft(draft);
          }
          toast.success(
            targetMode === "hindsight"
              ? "Generated & cached grounded proposal in Firestore"
              : "Generated & cached stateless baseline in Firestore"
          );
        } else {
          toast.error(json.error || "Generation failed");
        }
      } finally {
        inflightGenRef.current.delete(key);
        setGenerating(false);
      }
    },
    [activeWorkspace]
  );

  // Strict Cache-First load from Firestore
  useEffect(() => {
    if (!activeWorkspace) return;
    let cancelled = false;

    async function loadCached() {
      const wsId = activeWorkspace!.id;
      const [rfpDoc, hDoc, sDoc] = await Promise.all([
        getRfp(rfpId),
        getDraft(rfpId, "hindsight", wsId),
        getDraft(rfpId, "stateless", wsId),
      ]);
      if (cancelled || !rfpDoc) return;

      setRfp(rfpDoc);
      setHindsightDraft(hDoc);
      setStatelessDraft(sDoc);
      if (hDoc?.recalledMemories) {
        setInspectedMemories(hDoc.recalledMemories);
      }

      // Only generate if NO cached hindsight draft exists in Firestore
      if (!hDoc) {
        await generateDraft(rfpDoc, "hindsight", false);
      }
    }

    loadCached();
    return () => {
      cancelled = true;
    };
  }, [rfpId, activeWorkspace, generateDraft]);

  const handleModeSwitch = async (nextMode: "hindsight" | "stateless") => {
    setMode(nextMode);
    if (!rfp) return;
    if (nextMode === "stateless" && !statelessDraft) {
      await generateDraft(rfp, "stateless", false);
    } else if (nextMode === "hindsight" && !hindsightDraft) {
      await generateDraft(rfp, "hindsight", false);
    }
  };

  const activeDraft = mode === "hindsight" ? hindsightDraft : statelessDraft;

  const handleSectionEdit = (sectionId: string, newContent: string) => {
    if (!activeDraft) return;
    const updated: DraftRecord = {
      ...activeDraft,
      sections: activeDraft.sections.map((s) =>
        s.section_id === sectionId ? { ...s, content_markdown: newContent } : s
      ),
      updatedAt: new Date().toISOString(),
    };
    if (mode === "hindsight") {
      setHindsightDraft(updated);
    } else {
      setStatelessDraft(updated);
    }
  };

  const persistActiveDraft = async (silent = false) => {
    if (!activeDraft) return;
    try {
      await saveDraft(activeDraft);
      if (!silent) toast.success("Proposal edits saved to Firebase");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save draft to Firebase"
      );
    }
  };

  const handleRunDeviationAudit = async (sectionId: string, content: string) => {
    if (!activeWorkspace || !rfp || !hindsightDraft) return;
    setAuditingSection(sectionId);
    try {
      const res = await fetch("/api/proposal/check-deviation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memoryBankId: activeWorkspace.memoryBankId,
          industry: rfp.industry,
          sectionId,
          editedContent: content,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const otherAlerts = hindsightDraft.alerts.filter(
          (a) => a.section_id !== sectionId
        );
        const updatedDraft: DraftRecord = {
          ...hindsightDraft,
          alerts: [...otherAlerts, ...(json.alerts || [])],
          updatedAt: new Date().toISOString(),
        };
        setHindsightDraft(updatedDraft);
        await saveDraft(updatedDraft);
        toast.success("Deviation audit updated & saved");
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
    const updatedDraft: DraftRecord = {
      ...hindsightDraft,
      sections: hindsightDraft.sections.map((s) =>
        s.section_id === alert.section_id
          ? { ...s, content_markdown: updatedContent }
          : s
      ),
      alerts: hindsightDraft.alerts.map((a) =>
        a.id === alert.id ? { ...a, resolved: true } : a
      ),
      updatedAt: new Date().toISOString(),
    };

    setHindsightDraft(updatedDraft);
    await saveDraft(updatedDraft);
    toast.success(`Applied Hindsight fix: ${alert.issue_title}`);
  };

  const handleExport = async (cleanClientMode: boolean, format: "docx" | "md") => {
    if (!rfp || !hindsightDraft || !activeWorkspace) return;
    const res = await fetch(`/api/proposal/${rfp.id}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: rfp.title,
        clientName: rfp.clientName,
        industry: rfp.industry,
        dealValue: rfp.dealValue,
        companyName: activeWorkspace.name,
        sections: hindsightDraft.sections,
        alerts: hindsightDraft.alerts,
        cleanClientMode,
        format,
      }),
    });
    if (!res.ok) {
      toast.error("Export failed");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rfp.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-proposal.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInspectMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoryQuery.trim() || !activeWorkspace) return;
    setInspecting(true);
    try {
      const res = await fetch(
        `/api/memory/inspect?memoryBankId=${encodeURIComponent(
          activeWorkspace.memoryBankId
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
    <div className="flex min-h-screen flex-col bg-zinc-50 lg:h-screen lg:overflow-hidden">
      {/* Top Control Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-5 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-base font-semibold text-zinc-900">
              {rfp?.title || "Proposal Studio"}
            </h1>
            {rfp && (
              <Badge variant="outline" className="text-[11px]">
                {rfp.clientName} · {rfp.industry}
              </Badge>
            )}
            {activeDraft && (
              <Badge variant="secondary" className="gap-1 text-[10px] font-normal">
                <Clock className="h-3 w-3" />
                Cached · Generated {formatRelative(activeDraft.updatedAt)}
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
            onClick={() => rfp && generateDraft(rfp, mode, true)}
            disabled={generating || !rfp}
          >
            <RefreshCw
              className={cn("mr-1.5 h-3.5 w-3.5", generating && "animate-spin")}
            />
            {generating ? "Generating..." : "Regenerate Draft"}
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
              <DropdownMenuItem onClick={() => handleExport(true, "docx")}>
                Word (.docx) — Clean Client Copy
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport(false, "docx")}>
                Word (.docx) — Internal Review Copy
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport(true, "md")}>
                Markdown (.md)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Split-Screen Workspace */}
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        {/* Left Pane (62%): Proposal Editor */}
        <div className="w-full space-y-5 border-b border-zinc-200 p-4 sm:p-6 lg:w-[62%] lg:overflow-y-auto lg:border-b-0 lg:border-r">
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
              <strong>Stateless Baseline Mode:</strong> Generated with zero institutional memory—no past win/loss debriefs, no Knowledge Bank citations, and no Deviation Guardrails. Toggle back to <strong>Hindsight Memory</strong> to compare.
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
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-zinc-600"
                      onClick={async () => {
                        const wasEditing = Boolean(editingSections[section.section_id]);
                        setEditingSections((prev) => ({
                          ...prev,
                          [section.section_id]: !prev[section.section_id],
                        }));
                        if (wasEditing) {
                          await persistActiveDraft();
                        }
                      }}
                    >
                      {editingSections[section.section_id] ? (
                        <>
                          <Eye className="mr-1 h-3.5 w-3.5" /> Preview
                        </>
                      ) : (
                        <>
                          <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                        </>
                      )}
                    </Button>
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
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {editingSections[section.section_id] ? (
                    <Textarea
                      rows={8}
                      value={section.content_markdown}
                      onChange={(e) =>
                        handleSectionEdit(section.section_id, e.target.value)
                      }
                      onBlur={() => void persistActiveDraft(true)}
                      className="font-mono text-xs leading-relaxed text-zinc-800"
                    />
                  ) : (
                    <div className="rounded-md border border-zinc-200 bg-white px-4 py-3">
                      <MarkdownView content={section.content_markdown} />
                    </div>
                  )}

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
            "w-full bg-white p-4 transition-opacity sm:p-5 lg:w-[38%] lg:overflow-y-auto",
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
