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
  Plus,
  Activity,
  BrainCircuit,
} from "lucide-react";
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
  { href: "/debriefs", label: "Deal Memory & Debriefs", icon: BookOpenCheck },
  { href: "/onboarding", label: "Company Onboarding", icon: Building2 },
  { href: "/settings/integrations", label: "Integrations & Webhooks", icon: Webhook },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, activeWorkspace, setActiveWorkspaceId } = useWorkspace();
  const [health, setHealth] = useState<HealthState | null>(null);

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

  const isStudio = pathname.startsWith("/proposal/");

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      {/* Slim Left Navigation Rail */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <div className="flex h-14 items-center gap-2.5 border-b border-zinc-200 px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
            <BrainCircuit className="h-4 w-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-zinc-900">
              BidSight
            </span>
            <span className="text-[11px] leading-none text-zinc-500">
              Hindsight Proposal Agent
            </span>
          </div>
        </div>

        {/* Workspace Switcher */}
        <div className="border-b border-zinc-200 p-3">
          <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Active Workspace
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex w-full items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100">
              <span className="truncate">
                {activeWorkspace?.name || "Loading workspace..."}
              </span>
              <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-zinc-400" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {workspaces.map((ws) => (
                <DropdownMenuItem
                  key={ws.id}
                  onClick={() => setActiveWorkspaceId(ws.id)}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="truncate">{ws.name}</span>
                  {ws.id === activeWorkspace?.id && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push("/onboarding")}
                className="flex items-center gap-1.5 text-xs font-medium text-zinc-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Connect Your Company
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-0.5 p-2.5">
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

          <div
            className={cn(
              "mt-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium",
              isStudio
                ? "bg-zinc-900 text-white"
                : "text-zinc-400"
            )}
          >
            <SplitSquareHorizontal className="h-4 w-4 shrink-0" />
            <span>Proposal Studio</span>
            {isStudio && (
              <span className="ml-auto rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                Active
              </span>
            )}
          </div>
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
                    health?.hindsightOk ? "text-emerald-700 font-medium" : "text-amber-700"
                  }
                >
                  {health?.hindsightOk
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
                    health?.groqOk ? "text-emerald-700 font-medium" : "text-amber-700"
                  }
                >
                  {health?.groqOk ? "Ready" : "Key Needed"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  );
}
