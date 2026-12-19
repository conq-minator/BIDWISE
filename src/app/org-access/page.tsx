"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Building2,
  ShieldAlert,
  Copy,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-context";
import {
  joinOrganizationByCode,
  createOrganizationWorkspace,
} from "@/lib/firestore-service";
import { DEMO_ORG_CREDS } from "@/lib/seed-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

export default function OrgAccessPage() {
  const router = useRouter();
  const { user, signInAsDemoGuest } = useAuth();
  const { setActiveWorkspaceId, refreshWorkspaces } = useWorkspace();

  const [orgCode, setOrgCode] = useState("");
  const [passcode, setPasscode] = useState("");
  const [showJoinPass, setShowJoinPass] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [showDemoHelper, setShowDemoHelper] = useState(false);

  // Create Org fields
  const [orgName, setOrgName] = useState("");
  const [newOrgCode, setNewOrgCode] = useState("");
  const [newOrgCodeEdited, setNewOrgCodeEdited] = useState(false);
  const [industry, setIndustry] = useState("FinTech, Enterprise SaaS");
  const [offerings, setOfferings] = useState(
    "Enterprise cloud architecture, security compliance, and managed delivery."
  );
  const [newPasscode, setNewPasscode] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    orgCode: string;
    passcode: string;
    name: string;
  } | null>(null);

  const ensureSessionUser = async () => {
    if (user) return user;
    await signInAsDemoGuest();
    return null;
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setJoining(true);
    try {
      if (!user) {
        await ensureSessionUser();
        toast.info("Session initialized — click Unlock Organization again.");
        setJoining(false);
        return;
      }
      const ws = await joinOrganizationByCode(orgCode, passcode, user);
      if (ws.isDemo) {
        fetch("/api/seed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceId: ws.id,
            memoryBankId: ws.memoryBankId,
            knowledgeBankId: ws.knowledgeBankId,
          }),
        }).catch(() => null);
      }
      await refreshWorkspaces();
      setActiveWorkspaceId(ws.id);
      toast.success(`Unlocked ${ws.name} (${ws.orgCode})`);
      router.push("/");
    } catch {
      setJoinError(
        "Wrong Project ID or Passcode. Please check your credentials or create a new organization."
      );
    } finally {
      setJoining(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await ensureSessionUser();
      toast.info("Session initialized — click Create Organization again.");
      return;
    }
    setCreating(true);
    try {
      const hsRes = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          offerings,
          targetIndustries: industry,
          typicalDealRange: "$100k - $500k",
          proposalVoice: "Executive Consultative",
        }),
      });
      const hsJson = await hsRes.json();

      const ws = await createOrganizationWorkspace(
        {
          name: orgName,
          orgCode: newOrgCode,
          offerings,
          targetIndustries: industry,
          typicalDealRange: "$100k - $500k",
          proposalVoice: "Executive Consultative",
          passcode: newPasscode,
          memoryBankId: hsJson.memoryBankId,
          knowledgeBankId: hsJson.knowledgeBankId,
          webhookSecret: hsJson.webhookSecret,
        },
        user
      );

      await refreshWorkspaces();
      setActiveWorkspaceId(ws.id);
      setCreatedCreds({
        orgCode: ws.orgCode,
        passcode: newPasscode,
        name: ws.name,
      });
      toast.success(`Created ${ws.name} (${ws.orgCode})`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create organization"
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6 py-10">
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
          Join or Create an Organization
        </h1>
        <p className="text-xs text-zinc-500">
          Enter your Project ID and Passcode to unlock an existing workspace, or create a new isolated organization.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Tabs defaultValue="join">
            <TabsList className="mb-4 grid w-full grid-cols-2">
              <TabsTrigger value="join" className="gap-1.5 text-xs">
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Join Existing</span>
              </TabsTrigger>
              <TabsTrigger value="create" className="gap-1.5 text-xs">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Create New</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="join" className="space-y-4">
              <form onSubmit={handleJoin} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Project ID
                  </label>
                  <Input
                    required
                    value={orgCode}
                    onChange={(e) => {
                      setOrgCode(e.target.value);
                      setJoinError(null);
                    }}
                    placeholder="e.g. ORG-BAH-2026"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Passcode
                  </label>
                  <div className="relative">
                    <Input
                      type={showJoinPass ? "text" : "password"}
                      required
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        setJoinError(null);
                      }}
                      placeholder="Enter organization passcode"
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowJoinPass(!showJoinPass)}
                      className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-700"
                      aria-label={showJoinPass ? "Hide passcode" : "Show passcode"}
                    >
                      {showJoinPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {joinError && (
                  <div className="space-y-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{joinError}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => router.push("/onboarding")}
                    >
                      Create & Upload New Company Data
                    </Button>
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={joining}>
                  {joining ? "Verifying..." : "Unlock Organization"}
                </Button>
              </form>

              {/* Collapsible Demo Credentials Helper */}
              <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs">
                <button
                  type="button"
                  onClick={() => setShowDemoHelper(!showDemoHelper)}
                  className="flex w-full items-center justify-between font-medium text-zinc-800"
                >
                  <span>Demo Organization Credentials</span>
                  {showDemoHelper ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showDemoHelper && (
                  <div className="mt-2.5 space-y-2 border-t border-zinc-200 pt-2.5">
                    {DEMO_ORG_CREDS.map((cred) => (
                      <div
                        key={cred.orgCode}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-200 bg-white p-2"
                      >
                        <div>
                          <div className="font-semibold text-zinc-900">
                            {cred.name}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Project ID: <code>{cred.orgCode}</code> · Passcode:{" "}
                            <code>{cred.passcode}</code>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setOrgCode(cred.orgCode);
                            setPasscode(cred.passcode);
                            setJoinError(null);
                            toast.info(`Filled credentials for ${cred.name}`);
                          }}
                        >
                          Fill Credentials
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="create" className="space-y-4">
              {createdCreds ? (
                <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-amber-950">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    Save Your Project ID & Passcode — Do Not Share Publicly
                  </div>
                  <p className="text-amber-900">
                    Workspace <strong>{createdCreds.name}</strong> is ready. Use these credentials whenever you or your team join this organization:
                  </p>
                  <div className="space-y-2 rounded border border-amber-200 bg-white p-3 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span>
                        Project ID: <strong>{createdCreds.orgCode}</strong>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6"
                        onClick={() => {
                          navigator.clipboard.writeText(createdCreds.orgCode);
                          toast.success("Copied Project ID");
                        }}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>
                        Passcode: <strong>{createdCreds.passcode}</strong>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6"
                        onClick={() => {
                          navigator.clipboard.writeText(createdCreds.passcode);
                          toast.success("Copied Passcode");
                        }}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => router.push("/onboarding")}>
                      Upload Company Proposals & CRM <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => router.push("/")}
                    >
                      Go to Dashboard
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreate} className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Organization Name
                    </label>
                    <Input
                      required
                      value={orgName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOrgName(val);
                        if (!newOrgCodeEdited) {
                          const clean = val
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 6);
                          setNewOrgCode(clean ? `ORG-${clean}-2026` : "");
                        }
                      }}
                      placeholder="e.g. Apex Cyber Defense"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Project ID
                    </label>
                    <Input
                      required
                      minLength={3}
                      value={newOrgCode}
                      onChange={(e) => {
                        setNewOrgCodeEdited(true);
                        setNewOrgCode(e.target.value.toUpperCase());
                      }}
                      placeholder="e.g. ORG-APEX-2026"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Target Industries
                    </label>
                    <Input
                      required
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Core Offerings
                    </label>
                    <Textarea
                      required
                      rows={2}
                      value={offerings}
                      onChange={(e) => setOfferings(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium">
                      Set Organization Passcode
                    </label>
                    <div className="relative">
                      <Input
                        type={showNewPass ? "text" : "password"}
                        required
                        minLength={4}
                        value={newPasscode}
                        onChange={(e) => setNewPasscode(e.target.value)}
                        placeholder="Choose a passcode"
                        className="pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-700"
                        aria-label={showNewPass ? "Hide passcode" : "Show passcode"}
                      >
                        {showNewPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={creating}>
                    {creating
                      ? "Creating Organization..."
                      : "Create Organization"}
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
