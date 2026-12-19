"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  SplitSquareHorizontal,
  ArrowRight,
  Sparkles,
  FileText,
  Clock,
  User,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-context";
import {
  listRfps,
  listWorkspaceDrafts,
  listDeals,
  listIngestedDocs,
} from "@/lib/firestore-service";
import { autoBootstrapOrUpdateProposal } from "@/lib/auto-proposal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DraftRecord, RfpRecord } from "@/types/bidsight";

function formatRelativeTime(iso: string | undefined): string {
  if (!iso) return "Not generated";
  const mins = Math.max(
    0,
    Math.round((Date.now() - Date.parse(iso)) / 60000)
  );
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

export default function ProposalHubPage() {
  const router = useRouter();
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const [rfps, setRfps] = useState<RfpRecord[]>([]);
  const [drafts, setDrafts] = useState<DraftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoSyncing, setAutoSyncing] = useState(false);
  const autoSyncKeyRef = useRef<string | null>(null);

  const loadHub = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rfpList, draftList] = await Promise.all([
        listRfps(activeWorkspaceId),
        listWorkspaceDrafts(activeWorkspaceId),
      ]);
      setRfps(rfpList);
      setDrafts(draftList);

      const syncKey = `${activeWorkspaceId}:${activeWorkspace?.dataUpdatedAt || "none"}:${rfpList.length}:${draftList.length}`;
      const latestHindsight = draftList.find((d) => d.mode === "hindsight");
      const isStale = Boolean(
        activeWorkspace?.dataUpdatedAt &&
          latestHindsight?.updatedAt &&
          activeWorkspace.dataUpdatedAt > latestHindsight.updatedAt
      );
      const needsAutoProposal =
        activeWorkspace &&
        !activeWorkspace.isDemo &&
        (rfpList.length === 0 || !latestHindsight || isStale);

      if (needsAutoProposal && autoSyncKeyRef.current !== syncKey) {
        autoSyncKeyRef.current = syncKey;
        const [dealsList, docsList] = await Promise.all([
          listDeals(activeWorkspaceId),
          listIngestedDocs(activeWorkspaceId),
        ]);
        if (dealsList.length > 0 || docsList.length > 0) {
          setAutoSyncing(true);
          try {
            const synced = await autoBootstrapOrUpdateProposal({
              workspace: activeWorkspace,
              deals: dealsList,
              docs: docsList,
              existingRfps: rfpList,
              existingDrafts: draftList,
            });
            if (synced) {
              const [updatedRfps, updatedDrafts] = await Promise.all([
                listRfps(activeWorkspaceId),
                listWorkspaceDrafts(activeWorkspaceId),
              ]);
              setRfps(updatedRfps);
              setDrafts(updatedDrafts);
              toast.success(
                synced.action === "created"
                  ? "Auto-created Hindsight Proposal from your uploaded company data"
                  : "Auto-updated Proposal Studio with your latest company data"
              );
            }
          } catch (err) {
            console.warn("Auto proposal sync failed:", err);
          } finally {
            setAutoSyncing(false);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, activeWorkspace]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const latestDraft = drafts[0] || null;
  const latestRfpId = latestDraft?.rfpId || rfps[0]?.id || null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900">
            <SplitSquareHorizontal className="h-5 w-5" />
            Proposal Studio Hub
          </h1>
          <p className="text-sm text-zinc-500">
            {activeWorkspace?.name || "Organization"} · All qualified RFPs and cached proposal drafts
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {latestRfpId && (
            <Button
              size="sm"
              onClick={() => router.push(`/proposal/${latestRfpId}`)}
            >
              Resume Latest Proposal
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          )}
          <Link
            href="/rfp/new"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            New RFP Intake
          </Link>
        </div>
      </div>

      {autoSyncing && (
        <Card className="border-emerald-200 bg-emerald-50/60">
          <CardContent className="flex items-center gap-3 py-3 text-xs text-emerald-900">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              Automatically qualifying an incoming RFP & drafting a Hindsight-grounded proposal from your uploaded company data...
            </span>
          </CardContent>
        </Card>
      )}

      {!loading && !autoSyncing && rfps.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="mb-3 h-8 w-8 text-zinc-300" />
            <h2 className="text-sm font-semibold text-zinc-900">
              No Proposals Drafted Yet
            </h2>
            <p className="mt-1 max-w-md text-xs text-zinc-500">
              Qualify an incoming RFP to generate a grounded proposal with Hindsight Memory citations, competitor counter-positioning, and Deviation Guardrails.
            </p>
            <div className="mt-4 flex gap-2.5">
              <Button
                size="sm"
                onClick={() => router.push("/rfp/new?demo=demo-rfp-a")}
              >
                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                Run Demo RFP A (Meridian Bank)
              </Button>
              <Link
                href="/rfp/new"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Upload Custom RFP
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {rfps.map((rfp) => {
            const rfpDrafts = drafts.filter((d) => d.rfpId === rfp.id);
            const hDraft = rfpDrafts.find((d) => d.mode === "hindsight");
            const sDraft = rfpDrafts.find((d) => d.mode === "stateless");
            const lastUpdated =
              hDraft?.updatedAt || sDraft?.updatedAt || rfp.createdAt;
            const owner =
              rfp.dealOwner ||
              rfp.matchScore?.recommended_bid_lead?.dealOwner ||
              "Unassigned";

            return (
              <Card key={rfp.id} className="border-zinc-200">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base font-semibold">
                        {rfp.title}
                      </CardTitle>
                      <Badge
                        className={
                          rfp.recommendation === "BID"
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                            : rfp.recommendation === "CONDITIONAL_BID"
                            ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                            : "bg-rose-100 text-rose-800 hover:bg-rose-100"
                        }
                      >
                        {rfp.recommendation} · {rfp.overallScore}/100
                      </Badge>
                    </div>
                    <CardDescription className="flex flex-wrap items-center gap-3 text-xs">
                      <span>
                        <strong>{rfp.clientName}</strong> · {rfp.industry} · $
                        {rfp.dealValue.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 text-zinc-600">
                        <User className="h-3 w-3" /> Owner: {owner}
                      </span>
                      <span className="flex items-center gap-1 text-zinc-500">
                        <Clock className="h-3 w-3" />{" "}
                        {hDraft
                          ? `Cached · Generated ${formatRelativeTime(lastUpdated)}`
                          : `Qualified ${formatRelativeTime(rfp.createdAt)}`}
                      </span>
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    {hDraft && (
                      <Badge variant="outline" className="text-[10px]">
                        Hindsight Draft Ready
                      </Badge>
                    )}
                    {sDraft && (
                      <Badge variant="secondary" className="text-[10px]">
                        Stateless Baseline Ready
                      </Badge>
                    )}
                    <Link
                      href={`/proposal/${rfp.id}`}
                      className={buttonVariants({ size: "sm" })}
                    >
                      Open in Studio
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
