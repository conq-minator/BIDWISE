"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { useAuth } from "@/components/auth-provider";
import {
  listAuthorizedWorkspaces,
  bootstrapDemoWorkspace,
} from "@/lib/firestore-service";
import type { WorkspaceRecord } from "@/types/bidsight";

interface WorkspaceContextValue {
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  activeWorkspace: WorkspaceRecord | null;
  setActiveWorkspaceId: (id: string) => void;
  refreshWorkspaces: (preferredId?: string) => Promise<WorkspaceRecord[]>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  workspaces: [],
  activeWorkspaceId: "",
  activeWorkspace: null,
  setActiveWorkspaceId: () => {},
  refreshWorkspaces: async () => [],
  loading: true,
});

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, firebaseReady } = useAuth();
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const autoBootstrapRef = useRef(false);

  const refreshWorkspaces = useCallback(async (preferredId?: string) => {
    if (!firebaseReady || !user) {
      setWorkspaces([]);
      setActiveId("");
      setLoading(false);
      return [];
    }

    setLoading(true);
    try {
      let list = await listAuthorizedWorkspaces(user.uid);

      // Zero-friction Demo Default: auto-unlock Booz Allen Hamilton (ORG-BAH-2026)
      // on first visit so `/` opens directly to the real-data Dashboard with no login wall.
      if (list.length === 0 && !autoBootstrapRef.current) {
        autoBootstrapRef.current = true;
        try {
          const demoWs = await bootstrapDemoWorkspace("bah", user);
          fetch("/api/seed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workspaceId: demoWs.id,
              memoryBankId: demoWs.memoryBankId,
              knowledgeBankId: demoWs.knowledgeBankId,
            }),
          }).catch(() => null);
          list = [demoWs];
        } catch (err) {
          console.error("Auto-bootstrap demo workspace failed:", err);
        }
      }

      setWorkspaces(list);
      const saved =
        typeof window !== "undefined"
          ? window.localStorage.getItem(`bidwise_workspace_${user.uid}`)
          : null;
      if (preferredId && list.some((w) => w.id === preferredId)) {
        setActiveId(preferredId);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(`bidwise_workspace_${user.uid}`, preferredId);
        }
      } else if (saved && list.some((w) => w.id === saved)) {
        setActiveId(saved);
      } else if (list.length > 0) {
        setActiveId(list[0].id);
      } else {
        setActiveId("");
      }
      return list;
    } catch {
      setWorkspaces([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [firebaseReady, user]);

  useEffect(() => {
    if (!authLoading) {
      refreshWorkspaces();
    }
  }, [authLoading, refreshWorkspaces]);

  const setActiveWorkspaceId = useCallback(
    (id: string) => {
      setActiveId(id);
      if (typeof window !== "undefined" && user) {
        window.localStorage.setItem(`bidwise_workspace_${user.uid}`, id);
      }
    },
    [user]
  );

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspaceId: activeWorkspace?.id || activeWorkspaceId,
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
