"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { DEMO_WORKSPACE_ID } from "@/lib/seed-data";

export interface WorkspaceRecord {
  id: string;
  slug: string;
  name: string;
  offerings: string;
  targetIndustries: string;
  typicalDealRange: string;
  proposalVoice: string;
  memoryBankId: string;
  knowledgeBankId: string;
  webhookSecret: string;
  isDemo: boolean;
}

interface WorkspaceContextValue {
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  activeWorkspace: WorkspaceRecord | null;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  workspaces: [],
  activeWorkspaceId: DEMO_WORKSPACE_ID,
  activeWorkspace: null,
  setActiveWorkspaceId: () => {},
  refreshWorkspaces: async () => {},
  loading: true,
});

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveId] = useState<string>(DEMO_WORKSPACE_ID);
  const [loading, setLoading] = useState(true);

  const refreshWorkspaces = useCallback(async () => {
    try {
      const res = await fetch("/api/workspaces");
      const data = await res.json();
      if (Array.isArray(data.workspaces)) {
        setWorkspaces(data.workspaces);
        const saved =
          typeof window !== "undefined"
            ? window.localStorage.getItem("bidsight_workspace_id")
            : null;
        if (
          saved &&
          data.workspaces.some((w: WorkspaceRecord) => w.id === saved)
        ) {
          setActiveId(saved);
        } else if (data.workspaces.length > 0) {
          setActiveId(data.workspaces[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshWorkspaces();
  }, [refreshWorkspaces]);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("bidsight_workspace_id", id);
    }
  }, []);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        setActiveWorkspaceId,
        refreshWorkspaces,
        loading,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
