"use client";

import React, { useState } from "react";
import { Webhook, Send, RotateCcw, Copy, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import { ENTERPRISE_OAUTH_CONNECTORS } from "@/lib/ingestion/adapters";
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
  const { activeWorkspace } = useWorkspace();
  const [testing, setTesting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [lastWebhookResult, setLastWebhookResult] = useState<string | null>(null);

  const curlSnippet = `curl -X POST http://localhost:3000/api/integrations/webhook/crm \\
  -H "Content-Type: application/json" \\
  -H "x-bidsight-secret: ${activeWorkspace?.webhookSecret || "dev-webhook-secret-change-me"}" \\
  -d '{
    "workspaceId": "${activeWorkspace?.id || "demo-acme-solutions"}",
    "dealTitle": "Cloud Security Mesh Rollout",
    "clientName": "Apex Financial",
    "industry": "FinTech",
    "dealValue": 205000,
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
          dealTitle: "Simulated HubSpot Closed-Won Deal",
          clientName: "Vertex Pay",
          industry: "FinTech",
          dealValue: 190000,
          outcome: "WON",
          notes:
            "Simulated CRM webhook event: client signed after 14-day zero-risk POC and phased milestone pricing.",
        }),
      });
      const json = await res.json();
      if (json.ok) {
        setLastWebhookResult(JSON.stringify(json, null, 2));
        toast.success("Inbound CRM webhook processed & retained into Hindsight");
      } else {
        toast.error(json.error || "Webhook test failed");
      }
    } finally {
      setTesting(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/seed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success("Demo workspace reset to clean 18-deal seed baseline");
      } else {
        toast.error(json.error || "Reset failed");
      }
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Integrations & Live CRM Webhooks
        </h1>
        <p className="text-sm text-zinc-500">
          Connect HubSpot, Salesforce, Zapier, or n8n to stream deal outcomes directly into Hindsight Memory.
        </p>
      </div>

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
      <Card className="border-zinc-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Demo Environment Controls
          </CardTitle>
          <CardDescription className="text-xs">
            Cleanly wipe rehearsal debriefs & drafts while preserving the 18-deal seed baseline.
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
            {resetting ? "Resetting..." : "Reset Demo State"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
