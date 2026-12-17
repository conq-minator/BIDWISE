"use client";

import React, { useState } from "react";
import { Webhook, Send, RotateCcw, Copy, CheckCircle2, Users, Shield } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-context";
import { ENTERPRISE_OAUTH_CONNECTORS } from "@/lib/ingestion/adapters";
import {
  saveDeal,
  reseedWorkspaceDeals,
  invalidateWorkspacePlaybooks,
} from "@/lib/firestore-service";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function IntegrationsPage() {
  const { user } = useAuth();
  const { activeWorkspace, refreshWorkspaces } = useWorkspace();
  const [testing, setTesting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [lastWebhookResult, setLastWebhookResult] = useState<string | null>(null);

  const curlSnippet = `curl -X POST http://localhost:3000/api/integrations/webhook/crm \\
  -H "Content-Type: application/json" \\
  -H "x-bidsight-secret: ${activeWorkspace?.webhookSecret || "dev-webhook-secret-change-me"}" \\
  -d '{
    "workspaceId": "${activeWorkspace?.id || "org-bah-2026"}",
    "memoryBankId": "${activeWorkspace?.memoryBankId || "bidsight-deal-memory"}",
    "dealTitle": "Cloud Security Mesh Rollout",
    "clientName": "Apex Financial",
    "industry": "FinTech",
    "dealValue": 205000,
    "dealOwner": "Darcel Schlecht",
    "outcome": "WON",
    "notes": "Closed-Won via HubSpot webhook: 2-Week Paid Discovery + 99.95% SLA credits approved."
  }'`;

  const handleSendTestEvent = async () => {
    if (!activeWorkspace) return;
    setTesting(true);
    try {
      const res = await fetch("/api/integrations/webhook/crm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-bidsight-secret": activeWorkspace.webhookSecret,
        },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          memoryBankId: activeWorkspace.memoryBankId,
          expectedSecret: activeWorkspace.webhookSecret,
          dealTitle: "Simulated HubSpot Closed-Won Deal",
          clientName: "Vertex Pay",
          industry: "FinTech",
          dealValue: 190000,
          dealOwner: "Darcel Schlecht",
          leadEngineer: "Priya Nair (Principal SA)",
          outcome: "WON",
          notes:
            "Simulated CRM webhook event: client signed after 14-day zero-risk POC and phased milestone pricing.",
        }),
      });
      const json = await res.json();
      if (json.ok && json.deal) {
        await saveDeal(json.deal);
        await invalidateWorkspacePlaybooks(activeWorkspace.id);
        await refreshWorkspaces();
        setLastWebhookResult(JSON.stringify(json, null, 2));
        toast.success("Inbound CRM webhook processed & retained into Firestore + Hindsight");
      } else {
        toast.error(json.error || "Webhook test failed");
      }
    } finally {
      setTesting(false);
    }
  };

  const handleResetDemo = async () => {
    if (!user || !activeWorkspace) return;
    setResetting(true);
    try {
      await reseedWorkspaceDeals(activeWorkspace.id, user);
      await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          memoryBankId: activeWorkspace.memoryBankId,
          knowledgeBankId: activeWorkspace.knowledgeBankId,
        }),
      });
      await invalidateWorkspacePlaybooks(activeWorkspace.id);
      await refreshWorkspaces();
      toast.success("Workspace re-synced with clean real-company baseline");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Organization Security, Integrations & Webhooks
        </h1>
        <p className="text-sm text-zinc-500">
          Manage Organization Access ID, authorized members, and live CRM webhooks for{" "}
          <strong>{activeWorkspace?.name || "Active Organization"}</strong>.
        </p>
      </div>

      {/* Organization Access Card */}
      {activeWorkspace && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Shield className="h-4 w-4 text-emerald-600" />
                Organization Access Control
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">
                  {activeWorkspace.orgCode}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7"
                  onClick={() => {
                    navigator.clipboard.writeText(activeWorkspace.orgCode);
                    toast.success("Copied Organization ID");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <CardDescription className="text-xs">
              Isolated Hindsight Memory Bank: <code>{activeWorkspace.memoryBankId}</code> · Knowledge Bank: <code>{activeWorkspace.knowledgeBankId}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-zinc-700">
              <Users className="h-3.5 w-3.5" />
              Authorized Member Emails ({activeWorkspace.memberEmails?.length || 0})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(activeWorkspace.memberEmails || []).map((email) => (
                <Badge key={email} variant="secondary" className="text-[11px] font-normal">
                  {email}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Inbound Webhook Console */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Webhook className="h-4 w-4" />
              Inbound CRM Webhook Endpoint
            </CardTitle>
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
              Active
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Endpoint: <code>POST /api/integrations/webhook/crm</code> · Secret:{" "}
            <code>{activeWorkspace?.webhookSecret || "—"}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <pre className="overflow-x-auto rounded-md bg-zinc-900 p-3 text-[11px] text-zinc-100">
            {curlSnippet}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(curlSnippet);
                toast.success("Copied cURL snippet");
              }}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Copy cURL
            </Button>
            <Button size="sm" onClick={handleSendTestEvent} disabled={testing}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {testing ? "Sending Event..." : "Send Test CRM Event"}
            </Button>
          </div>
          {lastWebhookResult && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Live Webhook Response
              </div>
              <pre className="text-[11px] text-emerald-900">{lastWebhookResult}</pre>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Enterprise OAuth Connector Stubs */}
      <div className="grid gap-4 md:grid-cols-3">
        {ENTERPRISE_OAUTH_CONNECTORS.map((c) => (
          <Card key={c.id}>
            <CardHeader className="pb-2">
              <Badge variant="outline" className="w-fit text-[10px]">
                {c.category}
              </Badge>
              <CardTitle className="mt-1 text-sm font-semibold">{c.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-zinc-600">
              <p>{c.description}</p>
              <Badge variant="secondary" className="text-[10px]">
                {c.status}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Demo State Reset */}
      {activeWorkspace?.isDemo && (
        <Card className="border-zinc-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Demo Environment Controls
            </CardTitle>
            <CardDescription className="text-xs">
              Re-sync real USAspending.gov + Maven CRM seed deals and refresh Hindsight banks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetDemo}
              disabled={resetting}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              {resetting ? "Syncing..." : "Re-sync Real Demo Dataset"}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
