"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Copy,
  FileSpreadsheet,
  MessageSquareText,
  Webhook,
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-context";
import {
  createOrganizationWorkspace,
  saveIngestedDoc,
  saveDealsBatch,
  saveDebrief,
  invalidateWorkspacePlaybooks,
  listDeals,
  listIngestedDocs,
  listRfps,
  listWorkspaceDrafts,
} from "@/lib/firestore-service";
import { autoBootstrapOrUpdateProposal } from "@/lib/auto-proposal";
import { extractDroppedFiles } from "@/lib/drop-files";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DealRecord, IngestedDocRecord } from "@/types/bidsight";

interface FilePreviewItem {
  id: string;
  filename: string;
  isScannedPdf: boolean;
  piiFindingsCount: number;
  clientName: string;
  industry: string;
  docType: string;
  effectiveDate: string;
  freshnessTier: string;
  summary: string;
  text: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    activeWorkspaceId,
    activeWorkspace,
    setActiveWorkspaceId,
    refreshWorkspaces,
  } = useWorkspace();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Company Identity + Project ID + Passcode
  const [companyName, setCompanyName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projectIdEdited, setProjectIdEdited] = useState(false);
  const [offerings, setOfferings] = useState("");
  const [targetIndustries, setTargetIndustries] = useState("FinTech, Enterprise SaaS");
  const [typicalDealRange, setTypicalDealRange] = useState("$50k - $250k");
  const [proposalVoice, setProposalVoice] = useState("Concise Technical");
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [creatingWs, setCreatingWs] = useState(false);
  const [newOrgCreds, setNewOrgCreds] = useState<{
    orgCode: string;
    passcode: string;
    name: string;
  } | null>(null);

  // Step 2: Bulk Files
  const [redactPii, setRedactPii] = useState(true);
  const [previews, setPreviews] = useState<FilePreviewItem[]>([]);
  const [previewingFiles, setPreviewingFiles] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [committingFiles, setCommittingFiles] = useState(false);
  const [ingestStats, setIngestStats] = useState<{
    ready_count: number;
    pending_count: number;
    failed_count: number;
  } | null>(null);

  // Step 3: CRM & Notes
  const [crmHeaders, setCrmHeaders] = useState<string[]>([]);
  const [crmRows, setCrmRows] = useState<Array<Record<string, string>>>([]);
  const [crmMapping, setCrmMapping] = useState<Record<string, string | null>>({});
  const [mappingCrm, setMappingCrm] = useState(false);
  const [draggingCrm, setDraggingCrm] = useState(false);
  const [committingCrm, setCommittingCrm] = useState(false);
  const [crmCommitted, setCrmCommitted] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const [rawNotes, setRawNotes] = useState("");
  const [importingNotes, setImportingNotes] = useState(false);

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

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreatingWs(true);
    try {
      const hsRes = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: companyName,
          offerings,
          targetIndustries,
          typicalDealRange,
          proposalVoice,
        }),
      });
      const hsJson = await hsRes.json();
      if (!hsJson.ok) {
        toast.error(hsJson.error || "Failed to provision Hindsight banks");
        return;
      }

      const ws = await createOrganizationWorkspace(
        {
          name: companyName,
          orgCode: projectId,
          offerings,
          targetIndustries,
          typicalDealRange,
          proposalVoice,
          passcode,
          memoryBankId: hsJson.memoryBankId,
          knowledgeBankId: hsJson.knowledgeBankId,
          webhookSecret: hsJson.webhookSecret,
        },
        user
      );
      await refreshWorkspaces(ws.id);
      setActiveWorkspaceId(ws.id);
      setNewOrgCreds({
        orgCode: ws.orgCode,
        passcode,
        name: ws.name,
      });
      toast.success(`Provisioned ${ws.name} (Project ID: ${ws.orgCode})`);
      setStep(2);
    } finally {
      setCreatingWs(false);
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;
    setPreviewingFiles(true);
    setIngestStats(null);
    const form = new FormData();
    form.append("redactPii", String(redactPii));
    for (const f of fileArray) {
      form.append("files", f);
    }
    try {
      const res = await fetch("/api/ingest/files/preview", {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (json.ok) {
        setPreviews(json.previews);
        toast.success(`Parsed ${json.previews.length} document(s)`);
      } else {
        toast.error(json.error || "Preview failed");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "File preview failed");
    } finally {
      setPreviewingFiles(false);
    }
  };

  const handleFileDrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processFiles(e.target.files);
      e.target.value = "";
    }
  };

  const handleCommitFiles = async (): Promise<boolean> => {
    if (!activeWorkspace) {
      toast.error("Create or select an organization workspace first.");
      return false;
    }
    setCommittingFiles(true);
    try {
      const res = await fetch("/api/ingest/files/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          memoryBankId: activeWorkspace.memoryBankId,
          knowledgeBankId: activeWorkspace.knowledgeBankId,
          items: previews.map((p) => ({ ...p, piiRedacted: redactPii })),
        }),
      });
      const json = await res.json();
      if (json.ok) {
        for (const docRec of (json.docs || []) as IngestedDocRecord[]) {
          await saveIngestedDoc(docRec);
        }
        if (Array.isArray(json.derivedDeals) && json.derivedDeals.length > 0) {
          await saveDealsBatch(json.derivedDeals as DealRecord[]);
        }
        await invalidateWorkspacePlaybooks(activeWorkspace.id);
        setIngestStats(json);
        if (json.hindsightError) {
          toast.warning(`Saved to Firestore; Hindsight warning: ${json.hindsightError}`);
        } else {
          toast.success(`Ingested ${json.ready_count} document(s) into Firestore & Hindsight`);
        }
        return true;
      } else {
        toast.error(json.error || "Ingest failed");
        return false;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save documents");
      return false;
    } finally {
      setCommittingFiles(false);
    }
  };

  const processCrmFile = async (file: File) => {
    setMappingCrm(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/ingest/crm/map", {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (json.ok) {
        setCrmHeaders(json.headers);
        setCrmRows(json.rows);
        setCrmMapping(json.mapping);
        setCrmCommitted(false);
        toast.success(`Auto-mapped ${json.totalRows} CRM rows`);
      } else {
        toast.error(json.error || "CRM mapping failed");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "CRM upload failed");
    } finally {
      setMappingCrm(false);
    }
  };

  const handleCrmUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processCrmFile(file);
    e.target.value = "";
  };

  const handleCommitCrm = async (): Promise<boolean> => {
    if (!activeWorkspace) {
      toast.error("No active workspace selected.");
      return false;
    }
    setCommittingCrm(true);
    try {
      const res = await fetch("/api/ingest/crm/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          memoryBankId: activeWorkspace.memoryBankId,
          mapping: crmMapping,
          rows: crmRows,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const importedDeals = (json.deals || []) as DealRecord[];
        await saveDealsBatch(importedDeals);
        await invalidateWorkspacePlaybooks(activeWorkspace.id);
        await refreshWorkspaces(activeWorkspace.id);
        setCrmCommitted(true);
        if (json.hindsightError) {
          toast.warning(`Saved ${json.importedCount} deals to Firestore; Hindsight note: ${json.hindsightError}`);
        } else {
          toast.success(`Imported ${json.importedCount} CRM deals into Firestore & Hindsight`);
        }
        return true;
      } else {
        toast.error(json.error || "CRM import failed");
        return false;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save CRM deals");
      return false;
    } finally {
      setCommittingCrm(false);
    }
  };

  const handleImportNotes = async (): Promise<boolean> => {
    if (!rawNotes.trim() || !activeWorkspace) return false;
    setImportingNotes(true);
    try {
      const res = await fetch("/api/ingest/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memoryBankId: activeWorkspace.memoryBankId,
          rawNotes,
          redactPii,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        const now = new Date().toISOString();
        const noteDeals: DealRecord[] = [];
        for (const item of json.items || []) {
          noteDeals.push({
            id: `note-${crypto.randomUUID()}`,
            workspaceId: activeWorkspace.id,
            dealTitle: item.dealTitle,
            clientName: item.clientName,
            clientDomain: null,
            industry: item.industry,
            dealValue: item.dealValue,
            outcome: item.outcome,
            winningCompetitor: item.competitor,
            primaryReasons: item.primaryReasons,
            pricingModel: "Debrief Note",
            summary: item.summary,
            dealOwner: item.dealOwner || "Sales Lead",
            leadEngineer: item.leadEngineer || "Solutions Architect",
            source: "Notes Paste",
            closedAt: now,
            isSeed: false,
          });
          await saveDebrief({
            id: `debrief-${crypto.randomUUID()}`,
            workspaceId: activeWorkspace.id,
            dealTitle: item.dealTitle,
            clientName: item.clientName,
            industry: item.industry,
            dealValue: item.dealValue,
            outcome: item.outcome,
            competitor: item.competitor,
            dealOwner: item.dealOwner || "Sales Lead",
            leadEngineer: item.leadEngineer || "Solutions Architect",
            notes: item.summary,
            createdAt: now,
          });
        }
        await saveDealsBatch(noteDeals);
        await invalidateWorkspacePlaybooks(activeWorkspace.id);
        await refreshWorkspaces(activeWorkspace.id);
        toast.success(`Extracted & retained ${json.count} deal debrief(s)`);
        setRawNotes("");
        return true;
      } else {
        toast.error(json.error || "Notes import failed");
        return false;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save debrief notes");
      return false;
    } finally {
      setImportingNotes(false);
    }
  };

  const handleFinishOnboarding = async () => {
    setFinishing(true);
    try {
      let didUploadNew = Boolean(ingestStats) || crmCommitted;
      if (crmRows.length > 0 && !crmCommitted) {
        const ok = await handleCommitCrm();
        if (ok) didUploadNew = true;
      }
      if (rawNotes.trim().length >= 10) {
        const ok = await handleImportNotes();
        if (ok) didUploadNew = true;
      }
      if (activeWorkspace) {
        try {
          const [dealsList, docsList, rfpList, draftList] = await Promise.all([
            listDeals(activeWorkspace.id),
            listIngestedDocs(activeWorkspace.id),
            listRfps(activeWorkspace.id),
            listWorkspaceDrafts(activeWorkspace.id),
          ]);
          if (dealsList.length > 0 || docsList.length > 0) {
            const res = await autoBootstrapOrUpdateProposal({
              workspace: activeWorkspace,
              deals: dealsList,
              docs: docsList,
              existingRfps: rfpList,
              existingDrafts: draftList,
              forceUpdate: didUploadNew,
            });
            if (res?.action === "created") {
              toast.success("Auto-created initial RFP & Hindsight Proposal in Proposal Studio");
            } else if (res?.action === "updated") {
              toast.success("Updated Proposal Studio draft with newly uploaded company data");
            }
          }
        } catch (err) {
          console.warn("Auto proposal bootstrap skipped:", err);
        }
        await refreshWorkspaces(activeWorkspace.id);
      }
      router.push("/");
    } finally {
      setFinishing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Plug-and-Play Company Onboarding
          </h1>
          <p className="text-sm text-zinc-500">
            Active Workspace: <strong>{activeWorkspace?.name || "None"}</strong>{" "}
            {activeWorkspace?.orgCode && <code>({activeWorkspace.orgCode})</code>}
          </p>
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3].map((s) => (
            <Button
              key={s}
              variant={step === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStep(s as 1 | 2 | 3)}
            >
              Step {s}
            </Button>
          ))}
        </div>
      </div>

      {/* Credentials Reminder Banner after creating a new org */}
      {newOrgCreds && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
            <div className="flex items-start gap-2 text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Save Your Credentials — Do Not Share Publicly:</strong>{" "}
                Project ID <code>{newOrgCreds.orgCode}</code> · Passcode{" "}
                <code>{newOrgCreds.passcode}</code>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(
                  `Project ID: ${newOrgCreds.orgCode} | Passcode: ${newOrgCreds.passcode}`
                );
                toast.success("Copied Project ID & Passcode");
              }}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Credentials
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 1: Company Identity */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4" />
              Step 1: Company Identity & Isolated Hindsight Banks
            </CardTitle>
            <CardDescription className="text-xs">
              Provisions a dedicated Memory Bank (<code>mb-*</code>), Knowledge Bank (<code>kb-*</code>), and Organization Passcode.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Company Name</label>
                  <Input
                    required
                    value={companyName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCompanyName(val);
                      if (!projectIdEdited) {
                        const clean = val
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, "")
                          .slice(0, 6);
                        setProjectId(clean ? `ORG-${clean}-2026` : "");
                      }
                    }}
                    placeholder="e.g. Aegis Cloud Security"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Project ID
                  </label>
                  <Input
                    required
                    minLength={3}
                    value={projectId}
                    onChange={(e) => {
                      setProjectIdEdited(true);
                      setProjectId(e.target.value.toUpperCase());
                    }}
                    placeholder="e.g. ORG-AEGIS-2026"
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">
                    Organization Access Passcode
                  </label>
                  <div className="relative">
                    <Input
                      type={showPasscode ? "text" : "password"}
                      required
                      minLength={4}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="Choose a passcode"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode(!showPasscode)}
                      className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-700"
                      aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                    >
                      {showPasscode ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Core Offerings</label>
                <Textarea
                  required
                  rows={3}
                  value={offerings}
                  onChange={(e) => setOfferings(e.target.value)}
                  placeholder="Describe your products, managed services, compliance certifications..."
                  className="text-xs"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium">Target Industries</label>
                  <Input
                    required
                    value={targetIndustries}
                    onChange={(e) => setTargetIndustries(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Typical Deal Range</label>
                  <Input
                    required
                    value={typicalDealRange}
                    onChange={(e) => setTypicalDealRange(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Proposal Voice</label>
                  <Input
                    required
                    value={proposalVoice}
                    onChange={(e) => setProposalVoice(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-between pt-2">
                {activeWorkspaceId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setStep(2)}
                  >
                    Skip (Use {activeWorkspace?.name})
                  </Button>
                ) : (
                  <div />
                )}
                <Button type="submit" disabled={creatingWs}>
                  {creatingWs ? "Provisioning Banks..." : "Create Isolated Workspace"}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Bulk Proposal Dropzone */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="h-4 w-4" />
                  Step 2: Bulk Historical Proposal Dropzone
                </CardTitle>
                <CardDescription className="text-xs">
                  Upload .pdf, .docx, .md, .txt, or .zip folders of past proposals and case studies.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>PII Redaction</span>
                <Switch checked={redactPii} onCheckedChange={setRedactPii} />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className={`relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                draggingFiles
                  ? "border-emerald-500 bg-emerald-50/70"
                  : "border-zinc-300 bg-zinc-50 hover:bg-zinc-100"
              }`}
            >
              <Upload className="pointer-events-none mb-2 h-6 w-6 text-zinc-400" />
              <span className="pointer-events-none text-sm font-medium text-zinc-800">
                {previewingFiles
                  ? "Extracting text & scanning PII..."
                  : draggingFiles
                  ? "Release to extract & scan files"
                  : "Drop or select multiple .pdf, .docx, .md, .txt, or .zip files (or a folder)"}
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.md,.txt,.zip"
                aria-label="Upload historical proposal documents"
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                onChange={handleFileDrop}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                  setDraggingFiles(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                  setDraggingFiles(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraggingFiles(false);
                }}
                onDrop={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraggingFiles(false);
                  const dropped = await extractDroppedFiles(e.dataTransfer);
                  if (dropped.length > 0) {
                    await processFiles(dropped);
                  } else {
                    toast.error("No readable files found in drop — try dropping individual files or a .zip");
                  }
                }}
              />
            </div>

            {previews.length > 0 && (
              <div className="space-y-3 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Filename</TableHead>
                      <TableHead className="text-xs">Client</TableHead>
                      <TableHead className="text-xs">Industry</TableHead>
                      <TableHead className="text-xs">Doc Type</TableHead>
                      <TableHead className="text-xs">Freshness</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previews.map((p, idx) => (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs font-medium">
                          {p.filename}
                          {p.piiFindingsCount > 0 && (
                            <div className="text-[10px] text-emerald-700">
                              {p.piiFindingsCount} PII items scrubbed
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            value={p.clientName}
                            onChange={(e) => {
                              const next = [...previews];
                              next[idx].clientName = e.target.value;
                              setPreviews(next);
                            }}
                            className="h-7 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={p.industry}
                            onChange={(e) => {
                              const next = [...previews];
                              next[idx].industry = e.target.value;
                              setPreviews(next);
                            }}
                            className="h-7 text-xs"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={p.docType}
                            onChange={(e) => {
                              const next = [...previews];
                              next[idx].docType = e.target.value;
                              setPreviews(next);
                            }}
                            className="h-7 text-xs"
                          />
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge
                            variant="outline"
                            className={
                              p.freshnessTier === "ACTIVE"
                                ? "text-emerald-700"
                                : "text-amber-700"
                            }
                          >
                            {p.freshnessTier}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {p.isScannedPdf ? (
                            <Badge variant="destructive" className="gap-1 text-[10px]">
                              <AlertTriangle className="h-3 w-3" /> Scanned PDF
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px]">
                              Ready
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex items-center justify-between">
                  {ingestStats ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Ready: {ingestStats.ready_count} · Pending:{" "}
                      {ingestStats.pending_count} · Failed: {ingestStats.failed_count}
                    </div>
                  ) : (
                    <div />
                  )}
                  <div className="flex gap-2">
                    <Button
                      onClick={handleCommitFiles}
                      disabled={committingFiles}
                      size="sm"
                    >
                      {committingFiles ? "Ingesting..." : "Ingest into Hindsight"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={committingFiles}
                      onClick={async () => {
                        if (previews.length > 0 && !ingestStats) {
                          const ok = await handleCommitFiles();
                          if (!ok) return;
                        }
                        setStep(3);
                      }}
                    >
                      Next: CRM & Debriefs <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {previews.length === 0 && (
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={() => setStep(3)}>
                  Skip to Step 3 <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3: CRM & Debrief Importer */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Step 3: Plug-and-Play CRM & Debrief Importer
            </CardTitle>
            <CardDescription className="text-xs">
              Import structured CRM exports (preserving Deal Owner), unstructured Slack/email notes, or connect live webhooks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="crm">
              <TabsList className="mb-4">
                <TabsTrigger value="crm" className="gap-1.5 text-xs">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> CRM CSV / Excel
                </TabsTrigger>
                <TabsTrigger value="notes" className="gap-1.5 text-xs">
                  <MessageSquareText className="h-3.5 w-3.5" /> Slack / Email Paste
                </TabsTrigger>
                <TabsTrigger value="webhook" className="gap-1.5 text-xs">
                  <Webhook className="h-3.5 w-3.5" /> Live Webhook
                </TabsTrigger>
              </TabsList>

              <TabsContent value="crm" className="space-y-4">
                <div
                  className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed p-6 text-xs text-zinc-700 transition-colors ${
                    draggingCrm
                      ? "border-emerald-500 bg-emerald-50/70"
                      : "border-zinc-300 bg-zinc-50 hover:bg-zinc-100"
                  }`}
                >
                  <FileSpreadsheet className="pointer-events-none h-4 w-4" />
                  <span className="pointer-events-none">
                    {mappingCrm
                      ? "Auto-mapping columns..."
                      : draggingCrm
                      ? "Release to auto-map CRM columns"
                      : "Drop or upload Salesforce / HubSpot / Custom .csv or .xlsx"}
                  </span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.xlsx,.xls"
                    aria-label="Upload CRM CSV or Excel file"
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                    onChange={handleCrmUpload}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                      setDraggingCrm(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                      setDraggingCrm(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingCrm(false);
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraggingCrm(false);
                      const dropped = await extractDroppedFiles(e.dataTransfer);
                      const csvOrXlsx =
                        dropped.find((f) => /\.(csv|tsv|xlsx|xls)$/i.test(f.name)) ||
                        dropped[0];
                      if (csvOrXlsx) {
                        await processCrmFile(csvOrXlsx);
                      } else {
                        toast.error("Drop a .csv, .tsv, or .xlsx CRM export file");
                      }
                    }}
                  />
                </div>

                {crmHeaders.length > 0 && (
                  <div className="space-y-3 rounded-md border border-zinc-200 p-4 text-xs">
                    <div className="font-semibold text-zinc-900">
                      AI Column Mapping Preview ({crmRows.length} rows detected)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {Object.entries(crmMapping).map(([field, col]) => (
                        <div
                          key={field}
                          className="flex items-center justify-between rounded bg-zinc-50 px-2.5 py-1.5"
                        >
                          <span className="font-medium text-zinc-700">{field}</span>
                          <select
                            value={col || ""}
                            onChange={(e) =>
                              setCrmMapping({
                                ...crmMapping,
                                [field]: e.target.value || null,
                              })
                            }
                            className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-xs"
                          >
                            <option value="">(Unmapped)</option>
                            {crmHeaders.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      onClick={handleCommitCrm}
                      disabled={committingCrm}
                    >
                      {committingCrm ? "Importing..." : "Import & Learn in Hindsight"}
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="notes" className="space-y-3">
                <Textarea
                  rows={6}
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder="Paste raw #wins-and-losses Slack threads, Gong call notes, or email post-mortems..."
                  className="text-xs"
                />
                <Button
                  size="sm"
                  onClick={handleImportNotes}
                  disabled={importingNotes}
                >
                  {importingNotes
                    ? "Extracting Debriefs..."
                    : "Extract & Retain into Hindsight"}
                </Button>
              </TabsContent>

              <TabsContent value="webhook" className="space-y-3 text-xs text-zinc-600">
                <p>
                  Send live Closed-Won / Closed-Lost events from HubSpot, Salesforce, or Zapier to{" "}
                  <code>POST /api/integrations/webhook/crm</code>.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/settings/integrations")}
                >
                  Open Webhook Console & Tester
                </Button>
              </TabsContent>
            </Tabs>

            <div className="mt-6 flex justify-end border-t border-zinc-200 pt-4">
              <Button onClick={handleFinishOnboarding} disabled={finishing}>
                {finishing
                  ? "Building Proposal & Syncing..."
                  : "Finish & Open Intelligence Overview"}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
