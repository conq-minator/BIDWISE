# TASKS.md — BidSight Build Tracker

## Phase 1: Repo & Foundation Setup
- [x] Create separated workspace folder structure (`research/`, `docs-and-pdfs/`, `raw-assets/`, `hyderabad-hackathon-project/`)
- [x] Initialize Git inside `hyderabad-hackathon-project/` with `.gitignore` and `.env.example`
- [x] Write `PRD.md`, `AGENTS.md`, `TASKS.md`, `MEMORY.md`, and `README.md`
- [x] Scaffold Next.js App Router + React 19 + Tailwind v4 + shadcn/ui
- [x] Install `@vectorize-io/hindsight-client`, `ai`, `@ai-sdk/groq`, `drizzle-orm`, `better-sqlite3`, `zod`, `unpdf`, `mammoth`, `papaparse`, `exceljs`, `docx`, `recharts`, `lucide-react`
- [x] Verify Hindsight SDK v1.3.2 types & Knowledge Bank REST signatures in `node_modules`
- [x] Implement `/api/health`

## Phase 2: Multi-Tenant Data & Plug-and-Play Ingestion Engine
- [x] Define Drizzle SQLite schema (`workspaces`, `deals`, `rfps`, `drafts`, `debriefs`, `deviation_alerts`, `ingested_docs`)
- [x] Implement PII sanitizer & temporal freshness tiering (`ACTIVE`, `AGING`, `ARCHIVED`)
- [x] Implement document parsers (`unpdf`, `mammoth`, `papaparse`, `exceljs`, `.zip` support)
- [x] Build `/api/workspaces` (Demo + isolated company workspace provisioning)
- [x] Build `/api/ingest/files/preview` and `/api/ingest/files/commit`
- [x] Build `/api/ingest/crm/map` and `/api/ingest/crm/commit`
- [x] Build `/api/ingest/notes` and `/api/integrations/webhook/crm`
- [x] Author 18-deal realistic seed dataset (`src/lib/seed-data.ts`) and `/api/seed`

## Phase 3: Core Hindsight Intelligence & Proposal Pipeline
- [x] Build `/api/dashboard/overview` (SQLite KPIs + Hindsight Mental Models / `reflect`)
- [x] Build `/api/rfp/analyze` (Groq `qwen/qwen3-32b` parse + Hindsight `recall` + `browser_search` + `gpt-oss-120b` 4-axis Match Score)
- [x] Build `/api/proposal/generate` (Dual `stateless` vs. `hindsight` modes + Knowledge Bank citations + Deviation Audit)
- [x] Build `/api/proposal/check-deviation` (Live editor deviation check)
- [x] Build `/api/deals/debrief` (3-step Closed-Loop Learning: retain experience -> consolidate observations -> refresh Mental Models)
- [x] Build `/api/memory/inspect` and `/api/proposal/[id]/export` (`.docx` Clean Client Copy vs. Internal Review Copy)

## Phase 4: Executive UI, Proposal Studio & Onboarding Wizard
- [x] Build App Shell with slim left nav rail, Workspace Switcher, and System Status Pill (`/api/health`)
- [x] Build Intelligence Overview (`/`) with 4 KPI cards, Recharts charts, and Hindsight Playbook Grid
- [x] Build New RFP Intake & Qualification (`/rfp/new`) with Demo RFP A & B quick-loads, Match Score Radar, Client Dossier, and Competitor Warning
- [x] Build Split-Screen Proposal Studio (`/proposal/[id]`) with `Stateless LLM` vs. `Hindsight Memory` toggle, Execution Trace Bar, Deviation Alert Cards, 1-click Fix, `.docx` export, and Right-Pane Memory Inspector
- [x] Build Deal Outcomes & Live Learning (`/debriefs`) with 3-step pipeline indicator
- [x] Build 3-Step Onboarding Wizard (`/onboarding`) & Live Integrations/Webhook Console (`/settings/integrations`)

## Phase 5: End-to-End Verification
- [x] Verify TypeScript (`npx tsc --noEmit`) and production build (`npm run build`)
- [ ] Configure `.env.local` with live `HINDSIGHT_API_KEY` & `GROQ_API_KEY` and run Journey A + Journey B end-to-end
