"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  SplitSquareHorizontal,
  BookOpenCheck,
  Building2,
  Webhook,
  ChevronDown,
  Upload,
  Activity,
  BrainCircuit,
  KeyRound,
  Copy,
  Menu,
  X,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface HealthState {
  ok: boolean;
  hindsightVersion: string | null;
  hindsightOk: boolean;
  groqOk: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/rfp/new", label: "New RFP Intake", icon: FilePlus2 },
  { href: "/proposal", label: "Proposal Studio", icon: SplitSquareHorizontal },
  { href: "/debriefs", label: "Deal Memory & Debriefs", icon: BookOpenCheck },
  { href: "/onboarding", label: "Upload Company Data", icon: Building2 },
  { href: "/settings/integrations", label: "Integrations & Webhooks", icon: Webhook },
  { href: "/about", label: "How BidWise Works", icon: Info },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { firebaseReady } = useAuth();
  const { workspaces, activeWorkspace, setActiveWorkspaceId, loading: wsLoading } =
    useWorkspace();
  const [health, setHealth] = useState<HealthState | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        setHealth({
          ok: Boolean(d.ok),
          hindsightVersion: d.services?.hindsight?.version || null,
          hindsightOk: Boolean(d.services?.hindsight?.ok),
          groqOk: Boolean(d.services?.groq?.ok),
        });
      })
      .catch(() => {
        setHealth({
          ok: false,
          hindsightVersion: null,
          hindsightOk: false,
          groqOk: false,
        });
      });
  }, []);

  const SidebarContent = (
    <>
      <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-zinc-900">
              BidWise
            </span>
            <span className="text-[11px] leading-none text-zinc-500">
              Hindsight Proposal Agent
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 md:hidden"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Organization Switcher */}
      <div className="border-b border-zinc-200 p-3">
        <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-zinc-400">
          <span>Organization</span>
          {activeWorkspace?.orgCode && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(activeWorkspace.orgCode);
                toast.success(`Copied ${activeWorkspace.orgCode}`);
              }}
              className="flex items-center gap-0.5 text-[10px] text-zinc-500 hover:text-zinc-900"
              title="Copy Project ID"
            >
              <code>{activeWorkspace.orgCode}</code>
              <Copy className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100">
            <span className="truncate">
              {activeWorkspace?.name ||
                (wsLoading ? "Loading Demo Workspace..." : "Select Organization")}
            </span>
            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-zinc-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            {workspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onClick={() => setActiveWorkspaceId(ws.id)}
                className="flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {ws.name} {ws.isDemo ? "(Demo)" : ""}
                  </div>
                  <div className="text-[10px] text-zinc-400">{ws.orgCode}</div>
                </div>
                {ws.id === activeWorkspace?.id && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                )}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => router.push("/org-access")}
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-900"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Join Existing Organization
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => router.push("/onboarding")}
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-900"
            >
              <Upload className="h-3.5 w-3.5" />
              New / Upload Company Data
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                active
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* System Status Pill */}
      <div className="border-t border-zinc-200 p-3">
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-2.5 text-[11px]">
          <div className="mb-1.5 flex items-center justify-between font-medium text-zinc-700">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-zinc-500" />
              System Status
            </span>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                health?.ok ? "bg-emerald-500" : "bg-amber-500"
              )}
            />
          </div>
          <div className="space-y-1 text-zinc-500">
            <div className="flex items-center justify-between">
              <span>Hindsight Cloud</span>
              <span
                className={
                  health?.hindsightOk
                    ? "font-medium text-emerald-700"
                    : "text-amber-700"
                }
              >
                {health === null
                  ? "Checking..."
                  : health.hindsightOk
                  ? health.hindsightVersion
                    ? `v${health.hindsightVersion}`
                    : "Connected"
                  : "Key Needed"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Groq Inference</span>
              <span
                className={
                  health?.groqOk
                    ? "font-medium text-emerald-700"
                    : "text-amber-700"
                }
              >
                {health === null
                  ? "Checking..."
                  : health.groqOk
                  ? "Ready"
                  : "Key Needed"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Firebase Auth/DB</span>
              <span
                className={
                  firebaseReady
                    ? "font-medium text-emerald-700"
                    : "text-amber-700"
                }
              >
                {firebaseReady ? "Ready" : "Keys Needed"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 md:flex-row">
      {/* Mobile Header */}
      <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-none text-zinc-900">
              BidWise
            </div>
            <div className="mt-0.5 truncate text-[10px] text-zinc-500">
              {activeWorkspace?.name || "Demo Workspace"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-zinc-200 bg-white">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white md:flex">
        {SidebarContent}
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-x-hidden">{children}</main>
    </div>
  );
}
