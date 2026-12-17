# BidSight

Persistent-memory B2B Proposal & RFP Intelligence Agent built on Hindsight (`https://api.hindsight.ai`), Groq, and Firebase (Auth + Cloud Firestore). BidSight qualifies incoming RFPs, recommends the best Bid Lead from historical win/loss data, drafts grounded proposals with competitor counter-positioning, flags strategic deviations, and learns from every logged outcome.

## The Real Problem

Most AI RFP tools are stateless text generators. They produce boilerplate faster, yet B2B win rates sit near 39% while teams spend 33 to 39 hours per bid. Generic LLMs do not remember why a FinTech deal was lost last quarter, which SLA credit a competitor used to win, which rigid pricing structure gets rejected, or which Deal Owner consistently closes a specific vertical.

## How BidSight Solves It

- **Dual-Bank Hindsight Architecture:** Separates authoritative reference documents in the Knowledge Bank (`kb-*`) from learned deal outcomes, observations, and Mental Models in the Memory Bank (`mb-*`).
- **Two-Step Organization Access Control:** Users sign in via Firebase Auth (`/login`: Google, Email/Password, or Demo Guest) and unlock their organization workspace via Project ID (`orgCode`) + Passcode (`/org-access`), enforced by `firestore.rules` (`memberUids`).
- **4-Axis Go / No-Go Qualification & Bid Lead Recommendation:** Scores Technical Fit, Pricing Alignment, Past Win Similarity, and Risk Coverage—combining internal Hindsight recall with live public company research (`browser_search`) and recommending the strongest Deal Owner & Solutions Architect.
- **Proposal Studio Hub & Cache-First Studio:** Browse all qualified RFPs in `/proposal`, compare `Stateless LLM` vs. `Hindsight Memory` side by side in `/proposal/[id]`, apply 1-click Deviation Fixes, and export `.docx` (Clean Client Copy or Internal Review Copy). Cached Firestore drafts and playbooks prevent redundant LLM calls on page reload.
- **Closed-Loop Learning:** Every logged Win/Loss debrief in `/debriefs` retains a new Experience into Hindsight, refreshes Mental Models, and invalidates the playbook cache so the next proposal adapts immediately.

## Real Data & Plug-and-Play Onboarding

- **Real Public Datasets (`scripts/fetch-real-data.ts`):** Pre-loads real federal contract awards from USAspending.gov and real CRM pipeline records (`sales_pipeline.csv`) across two isolated demo organizations:
  - **Booz Allen Hamilton** (`ORG-BAH-2026`, passcode: `bidsight-demo`)
  - **Accenture Federal Services** (`ORG-AFS-2026`, passcode: `afs-2026`)
- **Company Onboarding (`/onboarding`):** Provision a new isolated workspace (`orgCode` + passcode + `mb-*`/`kb-*`), drop `.pdf`/`.docx`/`.md`/`.zip` proposals with PII redaction, map arbitrary `.csv`/`.xlsx` CRM exports, paste raw Slack/email debriefs, or connect live webhooks in `/settings/integrations`.

## Architecture & Tech Stack

- **Frontend:** Next.js 16.5.3 (App Router, TypeScript, Turbopack), React 19.3.1, Tailwind CSS v4.3, shadcn/ui, Recharts, Lucide icons.
- **Auth & Database:** Firebase Auth + Cloud Firestore (`firebase@13.5.1`) with strict `memberUids` rules in `firestore.rules`.
- **Agent Memory:** `@vectorize-io/hindsight-client` (`https://api.hindsight.ai`) strictly inside `/api/*` routes.
- **LLM Inference:** Vercel AI SDK (`ai` + `@ai-sdk/groq`) with `openai/gpt-oss-120b` (structured outputs + `browser_search`) and `qwen/qwen3-32b`.
- **Document Processing:** `unpdf` (PDF), `mammoth` (DOCX), `papaparse` & `exceljs` (CSV/XLSX), `jszip` (ZIP), `docx` (Word `.docx` export).

## Running Locally

1. **Enter the repository directory and install dependencies:**
   ```bash
   cd hyderabad-hackathon-project
   npm install
   ```

2. **Configure `.env.local`:**
   Copy `.env.example` to `.env.local` and set:
   - `HINDSIGHT_API_URL=https://api.hindsight.ai` and `HINDSIGHT_API_KEY`
   - `GROQ_API_KEY`
   - Your 6 `NEXT_PUBLIC_FIREBASE_*` keys

3. **Apply Firestore Security Rules:**
   Deploy `firestore.rules` to your Firebase project and enable **Google**, **Email/Password**, and **Anonymous** providers in Firebase Authentication.

4. **Start the dev server:**
   ```bash
   npm run dev
   ```

## Demo Walkthrough

1. **Sign In (`/login`):** Click **Demo Guest Access** (or Google / Email).
2. **Unlock an Organization (`/org-access`):** Click **Demo Organization Credentials → Fill Demo Credentials** for **Booz Allen Hamilton (`ORG-BAH-2026` / `bidsight-demo`)** and unlock.
3. **Overview (`/`):** Click **Seed Real Workspace Data** (if empty) to populate USAspending.gov + Maven CRM deals, review the Win/Loss charts, Owner Win-Rate mini-table, and cached Playbooks.
4. **Qualify & Draft (`/rfp/new` → `/proposal/[id]`):** Load **Demo RFP A (Meridian Bank)**, inspect the Match Score, Recommended Bid Lead, and `Vanguard Systems` counter-strategy, then toggle `Stateless LLM` vs. `Hindsight Memory` in the Studio.
5. **Test Multi-Org Isolation (`/org-access`):** Join **Accenture Federal Services (`ORG-AFS-2026` / `afs-2026`)** and switch between organizations in the left rail.
