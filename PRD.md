# PRD.md — BidSight: Persistent-Memory Proposal & RFP Intelligence Agent

## 1. Product Vision & Strategic Scope
**BidSight** is an enterprise B2B Proposal & RFP Intelligence Agent built on **Hindsight** (`https://api.hindsight.ai`), **Groq**, and **Firebase (Auth + Cloud Firestore)**. Unlike stateless AI RFP writers that generate generic boilerplate, BidSight builds a compounding institutional memory of past proposals, win/loss debriefs, competitor tactics, client preferences, and Deal Ownership performance.

### Strictly Enforced Scope Guardrails
- **BUILD — Win/Loss Pattern Synthesis & Deal Ownership:** Track what changed between winning and losing bids across industries, pricing structures, SLAs, and Deal Owners (`dealOwner`, `leadEngineer`)—no HR bloat or quota trackers.
- **BUILD — Winning Blueprint Deviation Guardrails:** Detect strategic deviations correlated with past losses (e.g., omitted phased discovery phase).
- **BUILD — Competitor Gap Memory (via Loss Debriefs):** Capture competitor intelligence from internal loss debriefs; never fake scraping private competitor PDFs.
- **BUILD — Company Account Enrichment:** Recall internal Hindsight history for returning clients; run lightweight public web search (`browser_search`) strictly on the prospect company for new clients.
- **CUT — Macro Company-Growth Causality:** Never speculate whether vendor headcount growth caused a win/loss.
- **ADD — Side-by-Side "Stateless vs. Hindsight Memory" Comparison:** Toggle between a raw stateless LLM draft and the Hindsight-powered draft for the same RFP.

---

## 2. Technical Stack
| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16.5.3 (App Router, TypeScript, Turbopack) + React 19.3.1 |
| **Styling & UI** | Tailwind CSS v4.3 + shadcn/ui CLI v4 (`sonner`) + `lucide-react` + `recharts` |
| **Auth & Store** | Firebase Auth (Google, Email/Password, Anonymous Demo Guest) + Cloud Firestore (`firebase@13.5.1`) + `firestore.rules` |
| **Memory Engine** | `@vectorize-io/hindsight-client` (`https://api.hindsight.ai`) + Knowledge Banks REST API (`/v1/default/knowledge-banks`) strictly inside `/api/*` |
| **LLM Orchestration** | Vercel AI SDK (`ai` + `@ai-sdk/groq`), `openai/gpt-oss-120b` (with `browser_search`, `structuredOutputs`, `serviceTier: "auto"`), `qwen/qwen3-32b` |
| **Doc Parsing & Export** | `unpdf`, `mammoth`, `papaparse` + `exceljs`, `jszip`, `docx` |

---

## 3. Organization-Level Access Control & Multi-Org Isolation
BidSight enforces a two-step security model:
1. **Firebase Auth (`/login`):** Verifies user identity (`uid`, `email`) via Google Sign-In, Email/Password, or Anonymous Demo Guest Access.
2. **Organization Access Gate (`/org-access`):** Every workspace in Firestore (`workspaces` collection) has:
   - `orgCode`: Human-readable Organization ID (e.g., `ORG-BAH-2026`, `ORG-AFS-2026`)
   - `passcodeHash`: Salted SHA-256 hash of the organization's passcode
   - `ownerUid`, `memberUids: string[]`, `memberEmails: string[]`
   - `firestore.rules` restricts all reads/writes on `workspaces`, `deals`, `rfps`, `drafts`, `debriefs`, and `ingested_docs` strictly to authenticated users in `memberUids`.

### Real Single-Company Workspaces (`scripts/fetch-real-data.ts`)
- **`ORG-BAH-2026` — Booz Allen Hamilton** (Demo Passcode: `bidsight-demo`): 15 real federal IT/cyber/AI awards from USAspending.gov + Maven CRM `sales_pipeline.csv` deals (preserving real `sales_agent` as `dealOwner`) + 4 discoverable win/loss patterns.
- **`ORG-AFS-2026` — Accenture Federal Services** (Demo Passcode: `afs-2026`): 10 real federal modernization awards from USAspending.gov + competitive debriefs to demonstrate strict multi-organization isolation.

---

## 4. Strict Cache-First Policy (Zero-Waste Reloads)
- **Proposal Studio (`/proposal/[id]`):** Drafts are stored in Firestore under deterministic doc IDs `${rfpId}_${mode}`. On mount or tab switch, cached drafts load directly from Firestore with zero Groq/Hindsight calls unless missing or the user clicks **Regenerate Draft**.
- **Intelligence Overview (`/`):** Synthesized Hindsight Mental Models are cached in `workspaces/{id}.cachedPlaybooks` (`playbooksUpdatedAt`). Page reloads read from Firestore with zero LLM calls; cache invalidates on new debrief/ingestion or when the user clicks **Refresh Playbook**.

---

## 5. UI Views & API Surface
- **Pages:** `/login`, `/org-access`, `/` (Overview + Owner mini-table + Cache-First Playbooks), `/rfp/new` (Intake + 4-Axis Score + Recommended Bid Lead), `/proposal` (Proposal Studio Hub), `/proposal/[id]` (Split-Screen Studio), `/debriefs` (Deal Outcomes + Deal Owner selector), `/onboarding` (3-step wizard), `/settings/integrations` (Org ID, member list, inbound CRM webhook).
- **Server API Routes (Secrets Never Exposed to Browser):** `/api/health`, `/api/workspaces`, `/api/seed`, `/api/dashboard/playbooks`, `/api/rfp/analyze`, `/api/proposal/generate`, `/api/proposal/check-deviation`, `/api/proposal/[id]/export`, `/api/deals/debrief`, `/api/memory/inspect`, `/api/ingest/files/preview`, `/api/ingest/files/commit`, `/api/ingest/crm/map`, `/api/ingest/crm/commit`, `/api/ingest/notes`, `/api/integrations/webhook/crm`.
