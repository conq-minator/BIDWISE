import { HindsightClient } from "@vectorize-io/hindsight-client";
import type { PlaybookCard, RecalledMemoryItem } from "@/types/bidsight";

const HINDSIGHT_API_URL =
  process.env.HINDSIGHT_API_URL || "https://api.hindsight.ai";

function getConfiguredKeys(): string[] {
  const candidates = [
    process.env.HINDSIGHT_API_KEY || "",
    process.env.HINDSIGHT_API_2 || "",
  ];
  return candidates.filter((k) => Boolean(k && !k.includes("your_")));
}

let activeKeyIndex = 0;
const clientCache = new Map<string, HindsightClient>();

export function isHindsightConfigured(): boolean {
  return getConfiguredKeys().length > 0;
}

function getClientForKey(apiKey: string): HindsightClient {
  let client = clientCache.get(apiKey);
  if (!client) {
    client = new HindsightClient({
      baseUrl: HINDSIGHT_API_URL,
      apiKey,
    });
    clientCache.set(apiKey, client);
  }
  return client;
}

export function getHindsightClient(): HindsightClient {
  const keys = getConfiguredKeys();
  if (keys.length === 0) {
    throw new Error(
      "HINDSIGHT_API_KEY is not configured. Set it in .env.local to connect to Hindsight Cloud."
    );
  }
  const idx = activeKeyIndex < keys.length ? activeKeyIndex : 0;
  return getClientForKey(keys[idx]);
}

function isKeyFailoverError(errOrMessage: unknown): boolean {
  const msg =
    errOrMessage instanceof Error
      ? errOrMessage.message
      : String(errOrMessage || "");
  return /insufficient credits|scoped to the inference api|rate limit|quota|401|402|403|429/i.test(
    msg
  );
}

async function withHindsightClient<T>(
  fn: (client: HindsightClient) => Promise<T>
): Promise<T> {
  const keys = getConfiguredKeys();
  if (keys.length === 0) {
    throw new Error(
      "HINDSIGHT_API_KEY is not configured. Set it in .env.local to connect to Hindsight Cloud."
    );
  }

  const startIdx = activeKeyIndex < keys.length ? activeKeyIndex : 0;
  let lastError: unknown;

  for (let offset = 0; offset < keys.length; offset++) {
    const idx = (startIdx + offset) % keys.length;
    try {
      const result = await fn(getClientForKey(keys[idx]));
      activeKeyIndex = idx;
      return result;
    } catch (err) {
      lastError = err;
      if (!isKeyFailoverError(err) || offset === keys.length - 1) {
        throw err;
      }
      // Automatically fail over to HINDSIGHT_API_2 on quota/credit/scope errors
    }
  }

  throw lastError;
}

async function hindsightFetch(path: string, init?: RequestInit) {
  const keys = getConfiguredKeys();
  if (keys.length === 0) {
    throw new Error("HINDSIGHT_API_KEY is not configured.");
  }

  const url = `${HINDSIGHT_API_URL.replace(/\/$/, "")}${path}`;
  const startIdx = activeKeyIndex < keys.length ? activeKeyIndex : 0;
  let lastRes: Response | null = null;

  for (let offset = 0; offset < keys.length; offset++) {
    const idx = (startIdx + offset) % keys.length;
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${keys[idx]}`);
    if (!(init?.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(url, { ...init, headers });
    lastRes = res;

    if (res.ok || offset === keys.length - 1) {
      if (res.ok) activeKeyIndex = idx;
      return res;
    }

    if (res.status === 401 || res.status === 402 || res.status === 403 || res.status === 429) {
      continue;
    }

    return res;
  }

  return lastRes!;
}

export async function checkHindsightHealth() {
  if (!isHindsightConfigured()) {
    return {
      ok: false,
      configured: false,
      version: null as string | null,
      observationsEnabled: false,
      error: "HINDSIGHT_API_KEY not set",
    };
  }
  try {
    const version = await withHindsightClient((c) => c.getVersion());
    const probeRes = await hindsightFetch("/v1/default/banks?limit=1");
    if (!probeRes.ok) {
      const detail = await probeRes.text().catch(() => `HTTP ${probeRes.status}`);
      return {
        ok: false,
        configured: true,
        version: version.api_version,
        observationsEnabled: Boolean(version.features?.observations),
        mcpEnabled: Boolean(version.features?.mcp),
        error: detail,
      };
    }
    return {
      ok: true,
      configured: true,
      version: version.api_version,
      observationsEnabled: Boolean(version.features?.observations),
      mcpEnabled: Boolean(version.features?.mcp),
      activeKeySlot: activeKeyIndex + 1,
      fallbackConfigured: getConfiguredKeys().length > 1,
      error: null as string | null,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      version: null,
      observationsEnabled: false,
      error: err instanceof Error ? err.message : "Failed to reach Hindsight",
    };
  }
}

export async function ensureWorkspaceBanks(params: {
  memoryBankId: string;
  knowledgeBankId: string;
  companyName: string;
  background: string;
}) {
  // 1. Provision Knowledge Bank via REST API (idempotent)
  let kbStatus: "ready" | "fallback_memory_bank" = "ready";
  try {
    const kbRes = await hindsightFetch("/v1/default/knowledge-banks", {
      method: "POST",
      body: JSON.stringify({
        bank_id: params.knowledgeBankId,
        name: `${params.companyName} — Proposal Knowledge Bank`,
        description: `Approved proposals, technical architectures, SLAs, and case studies for ${params.companyName}.`,
      }),
    });
    if (!kbRes.ok && kbRes.status !== 409) {
      kbStatus = "fallback_memory_bank";
      await withHindsightClient((c) =>
        c.createBank(params.knowledgeBankId, {
          name: `${params.companyName} Knowledge Bank`,
          retainExtractionMode: "verbatim",
          enableObservations: false,
          reflectMission:
            "Authoritative repository of approved proposals, SLAs, architectures, and case studies.",
        })
      );
    }
  } catch {
    kbStatus = "fallback_memory_bank";
    await withHindsightClient((c) =>
      c.createBank(params.knowledgeBankId, {
        name: `${params.companyName} Knowledge Bank`,
        retainExtractionMode: "verbatim",
        enableObservations: false,
      })
    );
  }

  // 2. Provision Memory Bank and link Knowledge Bank
  await withHindsightClient((c) =>
    c.createBank(params.memoryBankId, {
      name: `${params.companyName} — Deal Intelligence`,
      reflectMission: `${params.background} Synthesize win/loss patterns, competitor tactics, pricing structures, and client preferences strictly from logged deal evidence.`,
      retainMission:
        "Extract deal outcomes (WON/LOST), industry, deal value, competitors, pricing models, compliance requirements, and explicit client feedback.",
      enableObservations: true,
      observationsMission:
        "Consolidate recurring win/loss drivers, competitor gaps, and industry-specific proposal guardrails with exact evidence counts.",
    })
  );

  try {
    await withHindsightClient((c) =>
      c.updateBankConfig(params.memoryBankId, {
        enableObservations: true,
        enableAutoConsolidation: true,
        knowledgeBanks: [params.knowledgeBankId],
      })
    );
  } catch {
    // Some server configurations restrict knowledgeBanks linking; retain/recall still work
  }

  return { kbStatus };
}

export async function retainDealMemory(
  memoryBankId: string,
  params: {
    content: string;
    timestamp?: string;
    context?: string;
    tags?: string[];
    metadata?: Record<string, string>;
    documentId?: string;
    async?: boolean;
  }
) {
  return withHindsightClient((c) =>
    c.retain(memoryBankId, params.content, {
      timestamp: params.timestamp,
      context: params.context,
      tags: params.tags,
      metadata: params.metadata,
      documentId: params.documentId,
      async: params.async ?? false,
    })
  );
}

export async function retainBatchMemories(
  memoryBankId: string,
  items: Array<{
    content: string;
    timestamp?: string;
    context?: string;
    tags?: string[];
    metadata?: Record<string, string>;
  }>,
  options?: { documentId?: string; documentTags?: string[]; async?: boolean }
) {
  return withHindsightClient((c) =>
    c.retainBatch(memoryBankId, items, {
      documentId: options?.documentId,
      documentTags: options?.documentTags,
      async: options?.async ?? true,
    })
  );
}

export async function ingestDocumentToKnowledgeBank(
  knowledgeBankId: string,
  params: {
    filename: string;
    text: string;
    metadata?: Record<string, string>;
    tags?: string[];
  }
): Promise<{ status: "ready" | "pending" | "failed"; mode: string }> {
  const textFilename = /\.(md|txt)$/i.test(params.filename)
    ? params.filename
    : `${params.filename}.md`;
  try {
    const res = await hindsightFetch(
      `/v1/default/knowledge-banks/${encodeURIComponent(knowledgeBankId)}/ingest`,
      {
        method: "POST",
        body: JSON.stringify({
          items: [
            {
              document_id: params.filename,
              filename: textFilename,
              text: params.text,
              tags: params.tags,
              metadata: params.metadata,
            },
          ],
          async: false,
        }),
      }
    );
    if (res.ok) {
      return { status: "ready", mode: "knowledge_bank_ingest" };
    }
  } catch {
    // Fall through to verbatim bank storage
  }

  const chunks = chunkText(params.text, 1800);
  await withHindsightClient((c) =>
    c.retainBatch(
      knowledgeBankId,
      chunks.map((chunk, idx) => ({
        content: `[Source Document: ${params.filename} | Section ${idx + 1}]\n${chunk}`,
        context: `Approved proposal passage from ${params.filename}`,
        tags: params.tags,
        metadata: {
          ...(params.metadata || {}),
          source_type: "approved_proposal",
          doc_id: params.filename,
          section: `Section ${idx + 1}`,
        },
      })),
      { async: false }
    )
  );

  return { status: "ready", mode: "verbatim_bank" };
}

export async function searchKnowledgeBank(
  knowledgeBankId: string,
  query: string,
  limit = 6
): Promise<Array<{ source_doc: string; excerpt: string; relevance_score: number; freshness_tier?: string }>> {
  try {
    const res = await hindsightFetch(
      `/v1/default/knowledge-banks/${encodeURIComponent(knowledgeBankId)}/search`,
      {
        method: "POST",
        body: JSON.stringify({ query, limit }),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{
          content?: string;
          text?: string;
          score?: number;
          filename?: string;
          document_id?: string;
          document_name?: string;
          metadata?: Record<string, string>;
        }>;
      };
      if (Array.isArray(data.results) && data.results.length > 0) {
        return data.results.slice(0, limit).map((r) => ({
          source_doc:
            r.filename ||
            r.document_name ||
            r.document_id ||
            r.metadata?.doc_id ||
            "Knowledge Bank Document",
          excerpt: (r.content || r.text || "").slice(0, 420),
          relevance_score: typeof r.score === "number" ? r.score : 0.85,
          freshness_tier: r.metadata?.freshness_tier || "ACTIVE",
        }));
      }
    }
  } catch {
    // Fallback to recall on kb-* bank
  }

  try {
    const res = await withHindsightClient((c) =>
      c.recall(knowledgeBankId, query, {
        budget: "mid",
        maxTokens: 2048,
      })
    );
    return (res.results || []).slice(0, limit).map((item) => ({
      source_doc:
        (item.metadata?.doc_id as string) ||
        item.document_id ||
        "Approved Proposal",
      excerpt: item.text.slice(0, 420),
      relevance_score: 0.85,
      freshness_tier: (item.metadata?.freshness_tier as string) || "ACTIVE",
    }));
  } catch {
    return [];
  }
}

export async function recallMemories(
  memoryBankId: string,
  query: string,
  options?: {
    types?: Array<"world" | "experience" | "observation">;
    budget?: "low" | "mid" | "high";
    tags?: string[];
    maxTokens?: number;
  }
): Promise<RecalledMemoryItem[]> {
  const response = await withHindsightClient((c) =>
    c.recall(memoryBankId, query, {
      types: options?.types,
      budget: options?.budget ?? "mid",
      tags: options?.tags,
      maxTokens: options?.maxTokens ?? 4096,
      includeEntities: true,
      includeSourceFacts: true,
    })
  );

  return (response.results || []).map((r, idx) => ({
    id: r.id || `mem-${idx}`,
    text: r.text,
    type: r.type || "experience",
    score: Math.max(0.5, 0.96 - idx * 0.04),
    timestamp: r.occurred_start || r.mentioned_at || undefined,
    context: r.context || undefined,
    metadata: (r.metadata as Record<string, unknown>) || undefined,
  }));
}

export async function reflectOnBank(
  memoryBankId: string,
  query: string,
  options?: {
    context?: string;
    budget?: "low" | "mid" | "high";
    tags?: string[];
  }
) {
  return withHindsightClient((c) =>
    c.reflect(memoryBankId, query, {
      context: options?.context,
      budget: options?.budget ?? "mid",
      tags: options?.tags,
      includeFacts: true,
    })
  );
}

export async function ensureAndRefreshMentalModels(
  memoryBankId: string,
  models: Array<{ id: string; name: string; sourceQuery: string; tags?: string[] }>
) {
  const existing = await withHindsightClient((c) =>
    c.listMentalModels(memoryBankId, { detail: "metadata" })
  ).catch(() => ({ items: [] }));

  const existingIds = new Set((existing.items || []).map((m) => m.id));

  for (const m of models) {
    if (!existingIds.has(m.id)) {
      await withHindsightClient((c) =>
        c.createMentalModel(memoryBankId, m.name, m.sourceQuery, {
          id: m.id,
          tags: m.tags,
          trigger: { refreshAfterConsolidation: true },
        })
      ).catch(() => null);
    } else {
      await withHindsightClient((c) =>
        c.refreshMentalModel(memoryBankId, m.id)
      ).catch(() => null);
    }
  }
}

export async function fetchPlaybookCards(
  memoryBankId: string
): Promise<PlaybookCard[]> {
  const cards: PlaybookCard[] = [];

  try {
    const list = await withHindsightClient((c) =>
      c.listMentalModels(memoryBankId, {
        detail: "content",
        limit: 10,
      })
    );
    for (const item of list.items || []) {
      if (item.content) {
        cards.push({
          id: item.id,
          title: item.name,
          industry: item.tags?.[0] || "Cross-Industry",
          pattern_summary: item.content.slice(0, 320),
          evidence_count:
            (
              item.reflect_response?.based_on as
                | { memories?: unknown[] }
                | undefined
            )?.memories?.length || 3,
          win_rate_impact: "Synthesized Mental Model",
          source_type: "mental_model",
        });
      }
    }
  } catch {
    // Ignore if none exist yet
  }

  if (cards.length === 0) {
    try {
      const reflection = await withHindsightClient((c) =>
        c.reflect(
          memoryBankId,
          "Summarize the top 3 concrete, evidence-backed winning proposal patterns and loss drivers across industries and competitors.",
          { budget: "low", includeFacts: true }
        )
      );
      if (reflection.text) {
        cards.push({
          id: "reflect-live-playbook",
          title: "Live Synthesized Deal Playbook",
          industry: "All Verticals",
          pattern_summary: reflection.text.slice(0, 420),
          evidence_count: reflection.based_on?.memories?.length || 1,
          win_rate_impact: "Hindsight Reflect",
          source_type: "reflect",
        });
      }
    } catch {
      // Bank might be empty on brand-new workspace
    }
  }

  return cards;
}

function chunkText(text: string, maxLen: number): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= maxLen) return [cleaned];
  const chunks: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    chunks.push(cleaned.slice(i, i + maxLen));
    i += maxLen;
  }
  return chunks;
}
