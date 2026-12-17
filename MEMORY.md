# MEMORY.md — Living Project Brain & Agent Handoff Log

## 1. Current Project State
BidSight has been upgraded to **Firebase Auth + Cloud Firestore (`firebase@13.5.1`)**, **Organization Access Gate (`orgCode` + SHA-256 `passcodeHash` + `memberUids` rules)**, **Proposal Studio Hub (`/proposal`)**, **Strict Cache-First reloading**, **Real USAspending.gov + Maven CRM datasets** (`ORG-BAH-2026` and `ORG-AFS-2026`), and **Deal Ownership (`dealOwner` + `leadEngineer`)**. `npx next typegen`, `npx tsc --noEmit`, and `npm run build` all pass cleanly with zero errors.

## 2. Architecture & Decision Log
- **2026-12-17 — Firebase v13 Modular Migration:** Retired `src/db/` (SQLite/Drizzle). Added `src/lib/firebase.ts` and `src/lib/firestore-service.ts` scoped by `workspaceId`, plus `firestore.rules` enforcing `request.auth != null` and `memberUids` isolation.
- **2026-12-17 — Organization Access Gate:** Added `/login` (`AuthProvider`: Google, Email/Password, Demo Guest) and `/org-access` (Join via `orgCode` + passcode verified via SHA-256 `passcodeHash` in `org_access_codes/{orgCode}`, or Create Organization).
- **2026-12-17 — Strict Cache-First Loading:** Stored proposal drafts at `drafts/${rfpId}_${mode}` and Mental Model playbooks at `workspaces/{id}.cachedPlaybooks`. Reloading `/` or `/proposal/[id]` triggers zero Groq or Hindsight `reflect` calls.
- **2026-12-17 — Real Data Fetcher (`scripts/fetch-real-data.ts`):** Fetched 40 Maven CRM pipeline rows (`sales_pipeline.csv`), 15 Booz Allen Hamilton awards (`USAspending.gov`), and 10 Accenture Federal Services awards (`USAspending.gov`), saving raw downloads to `../raw-assets/` and bundling `src/lib/real-datasets.json`.

## 3. Environment & Service Config
- **Hindsight Cloud URL:** `HINDSIGHT_API_URL=https://api.hindsight.ai` (Verified live `v1.3.0`, `observations: true`, `knowledge_banks: true`)
- **Groq Inference:** `GROQ_API_KEY` verified live (`HTTP 200`) in `.env.local`
- **Firebase Config:** Add the 6 `NEXT_PUBLIC_FIREBASE_*` keys from `.env.example` into `.env.local` and deploy `firestore.rules` to your Firebase project to activate live Auth & Firestore.

## 4. Known Issues & Fixes Applied
- Removed obsolete `src/db/` and SQLite routes (`src/app/api/dashboard/overview`, `src/app/api/proposal/[id]/route.ts`). Note: on Windows PowerShell, `[id]` requires `-LiteralPath` with `Remove-Item`.
- Added in-flight `useRef` guards in `/` and `/proposal/[id]` to prevent React Strict Mode double-fetches.
- Removed pre-create `getDoc` on non-existent workspace in `bootstrapDemoWorkspace()` (`src/lib/firestore-service.ts`) so `firestore.rules` (`resource.data.memberUids`) passes cleanly on first-time demo bootstrap. Verified live in browser (`ORG-BAH-2026` -> 40 deals, 88% win rate, 0 Firestore errors).

## 5. Next Immediate Step
Add your 6 `NEXT_PUBLIC_FIREBASE_*` credentials to `hyderabad-hackathon-project/.env.local`, apply `firestore.rules` in Firebase Console, start `npm run dev`, sign in via `/login`, and unlock `ORG-BAH-2026` (`bidsight-demo`) or `ORG-AFS-2026` (`afs-2026`) on `/org-access`.
