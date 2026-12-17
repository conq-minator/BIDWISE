# PRD.md — BidSight: Persistent-Memory Proposal & RFP Intelligence Agent

## 1. Product Vision & Strategic Scope
**BidSight** is an enterprise B2B Proposal & RFP Intelligence Agent built on **Hindsight** (Vectorize / Hindsight AI). Unlike stateless AI RFP writers that generate generic boilerplate, BidSight builds a compounding institutional memory of past proposals, win/loss debriefs, competitor tactics, and client preferences.

### Strictly Enforced Scope Guardrails
- **BUILD — Win/Loss Pattern Synthesis:** Track what changed between winning and losing bids across industries, deal sizes, pricing structures, and SLAs.
- **BUILD — Winning Blueprint Deviation Guardrails:** Detect strategic deviations correlated with past losses (e.g., omitted phased rollout milestone).
- **BUILD — Competitor Gap Memory (via Loss Debriefs):** Capture competitor intelligence from internal loss debriefs; never fake scraping private competitor PDFs.
- **BUILD — Company Account Enrichment:** Recall internal Hindsight history for returning clients; run lightweight public web search (`browser_search`) strictly on the prospect company for new clients.
- **CUT — Macro Company-Growth Causality:** Never speculate whether vendor headcount growth caused a win/loss. Reason only over explicit client feedback and logged objections.
- **ADD — Side-by-Side "Stateless vs. Hindsight Memory" Comparison:** Toggle between a raw stateless LLM draft and the Hindsight-powered draft for the same RFP.

---

## 2. Verified 2026 Industry Benchmarks (Loopio 2026 Report)
- **Volume vs. Win Rate:** Teams submit ~166 RFPs/year (up from 153), while win rates dropped to **39%** and shortlist advancement fell to **46%**.
- **The AI Paradox:** 79% of RFP teams (92% in software) use generative AI, yet win rates fall because stateless LLMs lack memory of why past bids lost.
- **Bandwidth & Qualification:** Teams spend 33 hours/RFP (39 hours enterprise); adherence to Go/No-Go qualification dropped to 75%.
- **Loss Leakage:** Uncaptured loss reasons in Slack/email cause teams to repeat the same mistakes.

---

## 3. Technical Stack
| Layer | Technology |
| --- | --- |
| **Framework** | Next.js (App Router, TypeScript, Turbopack) + React 19 |
| **Styling & UI** | Tailwind CSS v4 (`@theme inline`, `@tailwindcss/postcss`) + shadcn/ui (`sonner`) + `lucide-react` + `recharts` |
| **Memory Engine** | `@vectorize-io/hindsight-client` + Hindsight Knowledge Banks REST API (`/v1/default/knowledge-banks`) |
| **LLM Orchestration** | Vercel AI SDK (`ai` + `@ai-sdk/groq`), `openai/gpt-oss-120b` (with `browser_search`, `structuredOutputs`, `serviceTier: "auto"`), `qwen/qwen3-32b` |
| **Validation & DB** | Zod v4 + Drizzle ORM + SQLite (`better-sqlite3`) |
| **Doc Parsing & Export** | `unpdf` (PDF), `mammoth` (DOCX), `papaparse` + `exceljs` (CSV/XLSX), `jszip` (ZIP), `docx` (.docx export) |

---

## 4. Dual-Bank Hindsight Architecture (Multi-Tenant by Workspace)
Each workspace (`demo-acme-solutions` or `org-{slug}`) isolates its own pair of Hindsight banks:
1. **Knowledge Bank (`kb-{slug}`):** Stores unmodified past proposal documents, approved architectures, SLAs, and case studies for exact page/section grounding.
2. **Memory Bank (`mb-{slug}`):** Stores structured deal outcomes, win/loss debriefs, client preferences, and competitor tactics across Hindsight's four memory types (`world_fact`, `experience`, `observation`, `mental_model`) retrieved via TEMPR.

---

## 5. Core TypeScript Data Contracts
```typescript
export interface MatchScoreBreakdown {
  overall_score: number; // 0-100
  recommendation: "BID" | "CONDITIONAL_BID" | "NO_BID";
  axes: {
    technical_fit: { score: number; rationale: string; evidence_refs: string[] };
    pricing_alignment: { score: number; rationale: string; evidence_refs: string[] };
    past_win_similarity: { score: number; rationale: string; evidence_refs: string[] };
    risk_coverage: { score: number; rationale: string; evidence_refs: string[] };
  };
  competitor_warnings: Array<{
    competitor: string;
    known_strength: string;
    past_loss_pattern: string;
    recommended_counter: string;
  }>;
  client_dossier: {
    source: "HINDSIGHT_HISTORY" | "PUBLIC_WEB_RESEARCH" | "HYBRID";
    summary: string;
    known_preferences: string[];
    past_interactions_count: number;
  };
}

export interface DeviationAlert {
  id: string;
  section_id: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  issue_title: string;
  explanation: string;
  historical_proof: string;
  suggested_fix: string;
  memory_type: "observation" | "experience" | "mental_model" | "world_fact";
}

export interface ProposalSection {
  section_id: string;
  title: string;
  content_markdown: string;
  citations: Array<{ source_doc: string; excerpt: string; relevance_score: number }>;
  applied_memories: Array<{ text: string; memory_type: string; score: number }>;
}
```

---

## 6. REST API Surface
| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Verifies Hindsight Cloud (`getVersion`), Knowledge Bank status, and Groq API reachability |
| `/api/workspaces` | `GET / POST` | Lists workspaces or provisions a new isolated workspace (`createBank` + Knowledge Bank) |
| `/api/seed` | `POST` | Idempotent seeding of 18 historical deals + 2 Demo RFPs into SQLite & Hindsight Cloud |
| `/api/dashboard/overview` | `GET` | SQLite KPIs + Hindsight `reflect` Playbook cards |
| `/api/rfp/analyze` | `POST` | Parses RFP, recalls Hindsight history, runs `browser_search` if new client, returns `MatchScoreBreakdown` |
| `/api/proposal/generate` | `POST` | Generates `stateless` or `hindsight` proposal with citations, memories, and Deviation Audit |
| `/api/proposal/check-deviation` | `POST` | Live deviation check on edited proposal section |
| `/api/proposal/[id]/export` | `GET` | Exports styled `.docx` (`?clean=true` strips internal citations & alerts) |
| `/api/deals/debrief` | `POST` | Logs Won/Lost deal -> retains Experience -> consolidates Observations -> refreshes Mental Models |
| `/api/memory/inspect` | `GET` | Wrapper over Hindsight `recall()` for the Right-Pane Memory Inspector |
| `/api/ingest/files/preview` | `POST` | Parses `.pdf`/`.docx`/`.md`/`.zip`, runs PII scan & auto-classification |
| `/api/ingest/files/commit` | `POST` | Uploads raw docs to Knowledge Bank & batch-retains summaries to Memory Bank |
| `/api/ingest/crm/map` | `POST` | Auto-maps arbitrary `.csv`/`.xlsx` CRM columns to BidSight schema |
| `/api/ingest/crm/commit` | `POST` | Imports mapped CRM deals into SQLite & Hindsight with historical timestamps |
| `/api/ingest/notes` | `POST` | Parses unstructured Slack/email/Gong notes into structured deal debriefs |
| `/api/integrations/webhook/crm` | `POST` | Inbound webhook (`x-bidsight-secret`) for live CRM deal-close events |

---

## 7. UI Views
1. **Intelligence Overview (`/`):** 4 KPI cards, Recharts Win/Loss by Industry & Loss Drivers charts, and Hindsight Learned Playbook Grid.
2. **New RFP Intake & Qualification (`/rfp/new`):** Upload or 1-click Demo RFP A/B, 4-Axis Match Score Radar, Client Dossier, Competitor Warning.
3. **Split-Screen Proposal Studio (`/proposal/[id]`):** `Stateless LLM` vs. `Hindsight Memory` toggle, live Execution Trace Bar, section editor with inline citations & Deviation Alert Cards (1-click fix), `.docx` export, and Right-Pane Memory Inspector.
4. **Deal Outcomes & Live Learning (`/debriefs`):** Filterable deal table + `+ Log Deal Outcome` with 3-step live learning pipeline.
5. **Onboarding Wizard (`/onboarding`) & Integrations (`/settings/integrations`):** 3-step company setup, bulk file dropzone with PII sanitizer, CRM auto-mapper, notes paste, and live webhook tester.
