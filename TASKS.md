# TASKS.md — BidSight Build Tracker

## Phase 1: Repo & Foundation Setup
- [x] Create separated workspace folder structure (`research/`, `docs-and-pdfs/`, `raw-assets/`, `hyderabad-hackathon-project/`)
- [x] Initialize Git inside `hyderabad-hackathon-project/` with `.gitignore` and `.env.example`
- [x] Scaffold Next.js 16.5.3 + React 19.3 + Tailwind v4.3 + shadcn/ui CLI v4
- [x] Verify Hindsight Cloud (`https://api.hindsight.ai` v1.3.0) & Groq (`HTTP 200`)

## Phase 2: Firebase Auth, Firestore & Organization Access Gate
- [x] Install `firebase@13.5.1` and create `src/lib/firebase.ts`
- [x] Build `src/lib/firestore-service.ts` and retire `src/db/` (SQLite/Drizzle)
- [x] Build `AuthProvider` (`src/components/auth-provider.tsx`) and `/login` (Google, Email/Password, Demo Guest)
- [x] Build Organization Access Gate (`/org-access`) with `orgCode`, SHA-256 `passcodeHash`, `memberUids`, and Demo Credentials helper
- [x] Write `firestore.rules` enforcing `request.auth != null` and `memberUids` isolation

## Phase 3: Real Data & Deal Ownership
- [x] Create `scripts/fetch-real-data.ts` and download Maven CRM (`sales_pipeline.csv`) + USAspending.gov awards (`BOOZ ALLEN HAMILTON` & `ACCENTURE FEDERAL SERVICES`) into `../raw-assets/`
- [x] Seed `ORG-BAH-2026` (`bidsight-demo`) and `ORG-AFS-2026` (`afs-2026`) with `dealOwner` + `leadEngineer`
- [x] Add "Active Deals & Win Rate by Owner" mini-table on `/`
- [x] Add Hindsight-powered "Recommended Bid Lead" card on `/rfp/new`
- [x] Add `Deal Owner` selector to `/debriefs` and CRM auto-mapper

## Phase 4: Proposal Studio Hub & Strict Cache-First
- [x] Permanently enable Proposal Studio nav link -> `/proposal` (`src/app/proposal/page.tsx`)
- [x] Implement Cache-First `drafts/${rfpId}_${mode}` loading in `/proposal/[id]` with Strict Mode guard
- [x] Implement Cache-First `workspaces.cachedPlaybooks` loading on `/` with manual "Refresh Playbook" & auto-invalidation on debrief/ingest

## Phase 5: Verification & Doc Sync
- [x] Run `npx next typegen`, `npx tsc --noEmit`, and `npm run build` (0 errors)
- [x] Sync `PRD.md`, `MEMORY.md`, `TASKS.md`, `AGENTS.md`, and `README.md`
- [x] Add `NEXT_PUBLIC_FIREBASE_*` keys to `.env.local` and verify live Firebase Auth + Firestore flow in browser
