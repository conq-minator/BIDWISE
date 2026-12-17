"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileSpreadsheet,
  MessageSquareText,
  Webhook,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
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
  const {
    activeWorkspaceId,
    activeWorkspace,
    setActiveWorkspaceId,
    refreshWorkspaces,
  } = useWorkspace();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Company Identity
  const [companyName, setCompanyName] = useState("");
  const [offerings, setOfferings] = useState("");
  const [targetIndustries, setTargetIndustries] = useState("FinTech, Enterprise SaaS");
  const [typicalDealRange, setTypicalDealRange] = useState("$50k - $250k");
  const [proposalVoice, setProposalVoice] = useState("Concise Technical");
  const [creatingWs, setCreatingWs] = useState(false);

  // Step 2: Bulk Files
  const [redactPii, setRedactPii] = useState(true);
  const [previews, setPreviews] = useState<FilePreviewItem[]>([]);
  const [previewingFiles, setPreviewingFiles] = useState(false);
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
  const [committingCrm, setCommittingCrm] = useState(false);

  const [rawNotes, setRawNotes] = useState("");
  const [importingNotes, setImportingNotes] = useState(false);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingWs(true);
    try {
      const res = await fetch("/api/workspaces", {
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
      const json = await res.json();
      if (json.ok) {
        await refreshWorkspaces();
        setActiveWorkspaceId(json.workspace.id);
        toast.success(`Provisioned isolated workspace: ${json.workspace.name}`);
        setStep(2);
      } else {
        toast.error(json.error || "Failed to create workspace");
      }
    } finally {
      setCreatingWs(false);
    }
  };

  const handleFileDrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPreviewingFiles(true);
    setIngestStats(null);
    const form = new FormData();
    form.append("redactPii", String(redactPii));
    for (const f of Array.from(files)) {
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
    } finally {
      setPreviewingFiles(false);
    }
  };

  const handleCommitFiles = async () => {
    setCommittingFiles(true);
    try {
      const res = await fetch("/api/ingest/files/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          items: previews.map((p) => ({ ...p, piiRedacted: redactPii })),
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setIngestStats(json);
        toast.success(`Ingested ${json.ready_count} document(s) into Hindsight`);
      } else {
        toast.error(json.error || "Ingest failed");
      }
    } finally {
      setCommittingFiles(false);
    }
  };

  const handleCrmUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
        toast.success(`Auto-mapped ${json.totalRows} CRM rows`);
      } else {
        toast.error(json.error || "CRM mapping failed");
      }
    } finally {
      setMappingCrm(false);
    }
  };

  const handleCommitCrm = async () => {
    setCommittingCrm(true);
    try {
      const res = await fetch("/api/ingest/crm/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          mapping: crmMapping,
          rows: crmRows,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Imported ${json.importedCount} CRM deals into Hindsight`);
      } else {
        toast.error(json.error || "CRM import failed");
      }
    } finally {
      setCommittingCrm(false);
    }
  };

  const handleImportNotes = async () => {
    if (!rawNotes.trim()) return;
    setImportingNotes(true);
    try {
      const res = await fetch("/api/ingest/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          rawNotes,
          redactPii,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Extracted & retained ${json.count} deal debrief(s)`);
        setRawNotes("");
      } else {
        toast.error(json.error || "Notes import failed");
      }
    } finally {
      setImportingNotes(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Plug-and-Play Company Onboarding
          </h1>
          <p className="text-sm text-zinc-500">
            Active Workspace: <strong>{activeWorkspace?.name}</strong> (
            <code>{activeWorkspace?.memoryBankId}</code>)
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

      {/* Step 1: Company Identity */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4" />
              Step 1: Company Identity & Isolated Hindsight Banks
            </CardTitle>
            <CardDescription className="text-xs">
              Provisions a dedicated Memory Bank (<code>mb-*</code>) and Knowledge Bank (<code>kb-*</code>) for your organization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Company Name</label>
                  <Input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. NovaScale Systems"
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Target Industries</label>
                  <Input
                    required
                    value={targetIndustries}
                    onChange={(e) => setTargetIndustries(e.target.value)}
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep(2)}
                >
                  Skip (Use Current Workspace)
                </Button>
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
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 p-8 text-center hover:bg-zinc-100">
              <Upload className="mb-2 h-6 w-6 text-zinc-400" />
              <span className="text-sm font-medium text-zinc-800">
                {previewingFiles
                  ? "Extracting text & scanning PII..."
                  : "Drop or select multiple .pdf, .docx, .md, .txt, or .zip files"}
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.docx,.md,.txt,.zip"
                className="hidden"
                onChange={handleFileDrop}
              />
            </label>

            {previews.length > 0 && (
              <div className="space-y-3">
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
                      onClick={() => setStep(3)}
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
              Import structured CRM exports, unstructured Slack/email notes, or connect live webhooks.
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
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-zinc-300 bg-zinc-50 p-6 text-xs text-zinc-700 hover:bg-zinc-100">
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>
                    {mappingCrm
                      ? "Auto-mapping columns with Groq..."
                      : "Upload Salesforce / HubSpot / Custom .csv or .xlsx"}
                  </span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.xlsx,.xls"
                    className="hidden"
                    onChange={handleCrmUpload}
                  />
                </label>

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
              <Button onClick={() => router.push("/")}>
                Finish & Open Intelligence Overview
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
