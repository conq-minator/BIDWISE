# MEMORY.md — Living Project Brain & Agent Handoff Log

## 1. Current Project State
All 5 architectural layers of **BidSight** are implemented and verified with `npx tsc --noEmit` and `npm run build` (Next.js 16.5.3 + React 19.3 + Tailwind v4.3 + shadcn/ui CLI v4) inside `hyderabad-hackathon-project/`. All 16 API routes and all 6 frontend views (`/`, `/rfp/new`, `/proposal/[id]`, `/debriefs`, `/onboarding`, `/settings/integrations`) compile cleanly with zero TypeScript errors.

## 2. Architecture & Decision Log
- **2026-12-17 — Repo & Workspace Isolation:** Placed all application code inside `hyderabad-hackathon-project/` and kept `research/`, `docs-and-pdfs/`, and `raw-assets/` outside the Git repository.
- **2026-12-17 — Hindsight SDK v1.3.2 Verification:** Verified exact signatures in `node_modules/@vectorize-io/hindsight-client/dist/index.d.ts`. Confirmed `createBank`, `updateBankConfig` (with `knowledgeBanks` linking), `retain`, `retainBatch`, `recall`, `reflect`, `createMentalModel` (using camelCase `trigger: { refreshAfterConsolidation: true }`), `listMentalModels`, `refreshMentalModel`, and `getVersion`.
- **2026-12-17 — Knowledge Bank Fallback:** `src/lib/hindsight.ts` uses `/v1/default/knowledge-banks` REST API first and falls back cleanly to a verbatim-mode dedicated `kb-{slug}` bank via `retainBatch` if the REST endpoint is unavailable.
- **2026-12-17 — Groq AI SDK v7.1 + `browser_search`:** `src/lib/groq.ts` uses `@ai-sdk/groq` v4.0.97 with `openai/gpt-oss-120b` (`structuredOutputs: true`, `strictJsonSchema: true`, `serviceTier: "auto"`, and `groq.tools.browserSearch({})` for public company research) and `qwen/qwen3-32b` for fast parsing and stateless baseline drafting.
- **2026-12-17 — Next.js 16.5 Suspense & Base-UI:** Wrapped `<AppShell>` in `<Suspense>` in `src/app/layout.tsx` to satisfy Next.js 16.5 `usePathname()` prerendering rules; used `buttonVariants` / `onClick` instead of `asChild` for shadcn/ui CLI v4 (`@base-ui/react`) components.

## 3. Environment & Service Config
- **Hindsight Cloud URL:** `HINDSIGHT_API_URL=https://api.hindsight.ai` (Verified live: `api_version: 1.3.0`, `observations: true`, `knowledge_banks: true`, `file_upload_api: true`)
- **Auth:** `HINDSIGHT_API_KEY` and `GROQ_API_KEY` verified live (`GROQ HTTP: 200`) in `.env` / `.env.local`.
- **Default Demo Banks:** `HINDSIGHT_MEMORY_BANK_ID=bidsight-deal-memory`, `HINDSIGHT_KNOWLEDGE_BANK_ID=bidsight-proposal-docs`.
- **Database:** Local SQLite (`DATABASE_URL=file:./bidsight.db`) via Drizzle ORM + `better-sqlite3` with auto-DDL in `ensureDbSchema()`.

## 4. Known Issues & Fixes Applied
- Fixed `refresh_after_consolidation` -> `refreshAfterConsolidation` in `createMentalModel` trigger options (`src/lib/hindsight.ts`).
- Fixed `AppShell` `usePathname()` prerender error by wrapping in `<Suspense>` in `src/app/layout.tsx`.
- Fixed `asChild` prop errors by using `buttonVariants` and `onClick` handlers for `@base-ui/react` shadcn v4 components.

## 5. Next Immediate Step
Add `HINDSIGHT_API_KEY` and `GROQ_API_KEY` to `hyderabad-hackathon-project/.env.local`, start the dev server (`npm run dev`), verify `GET /api/health` returns `{ ok: true }`, click **Seed Demo Workspace** on `/`, and run Journey A (Demo RFP A) and Journey B (New Company Onboarding).
