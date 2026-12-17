# BidSight

Persistent-memory B2B Proposal & RFP Intelligence Agent built on Hindsight. BidSight qualifies incoming RFPs, drafts grounded proposals with competitor counter-positioning, flags strategic deviations against past winning patterns, and learns from every logged win or loss.

## The Real Problem

Most AI RFP tools are stateless text generators. They produce polished boilerplate faster, yet B2B win rates have fallen to 39% while teams spend 33 to 39 hours per bid. Generic LLMs do not remember why a FinTech deal was lost last quarter, which SLA credit a competitor used to win, or which rigid pricing structure consistently gets rejected. Without institutional memory, teams repeat the same mistakes and waste weeks on bids they should have declined upfront.

## How BidSight Solves It

BidSight separates authoritative reference material from learned deal intelligence using a Dual-Bank Hindsight architecture:

- **Knowledge Bank (`kb-*`):** Stores unmodified past winning proposals, approved technical architectures, SLA terms, and case studies so drafts cite exact source passages.
- **Memory Bank (`mb-*`):** Stores deal outcomes, loss debriefs, client preferences, and competitor tactics across Hindsight's four memory representations (`world_fact`, `experience`, `observation`, `mental_model`).
- **4-Axis Go / No-Go Qualification:** Evaluates incoming RFPs on Technical Fit, Pricing Alignment, Past Win Similarity, and Risk Coverage—combining internal Hindsight recall with live public company research (`browser_search`) for new prospects.
- **Strategic Deviation Guardrails:** Audits drafts against historical loss drivers (e.g., omitting a paid discovery phase in FinTech or burying HIPAA architecture in an appendix) and offers 1-click fixes.
- **Closed-Loop Learning:** Every new Win/Loss debrief is retained in Hindsight, updating observations and Mental Models so the next proposal adapts immediately.
- **Stateless vs. Hindsight Comparison Mode:** A live toggle in the Proposal Studio lets you switch between a generic zero-shot LLM draft and the memory-backed draft for the exact same RFP.

## Plugging In Your Own Company Data

Teams can onboard an isolated company workspace in `/onboarding` without writing code:

1. **Workspace Isolation:** Provision a dedicated company workspace (`mb-{slug}` and `kb-{slug}`), separate from the pre-seeded demo workspace.
2. **Bulk Historical Proposals:** Drop `.pdf`, `.docx`, `.md`, `.txt`, or `.zip` folders. BidSight extracts text, flags scanned PDFs, runs optional PII redaction, auto-tags deal metadata, and ingests raw files into the Knowledge Bank and summaries into the Memory Bank.
3. **CRM CSV / Excel Auto-Mapper:** Upload any Salesforce, HubSpot, or custom `.csv`/`.xlsx` export. An LLM inspects the headers and sample rows to auto-map columns to BidSight's schema before batch-retaining historical deals with original timestamps.
4. **Unstructured Debrief Paste:** Paste raw Slack threads, Gong notes, or email post-mortems to extract and retain discrete deal outcomes.
5. **Inbound CRM Webhook:** Connect HubSpot, Salesforce, Zapier, or n8n to `POST /api/integrations/webhook/crm` using your workspace secret key (`x-bidsight-secret`) for automatic post-deal learning.

## Architecture & Tech Stack

- **Frontend:** Next.js App Router (TypeScript), React 19, Tailwind CSS v4, shadcn/ui, Recharts, Lucide icons.
- **Agent Memory:** `@vectorize-io/hindsight-client` + Hindsight Knowledge Banks REST API (`https://api.hindsight.vectorize.io`).
- **LLM Inference:** Vercel AI SDK (`ai` + `@ai-sdk/groq`) with `openai/gpt-oss-120b` (structured outputs + server-side `browser_search`) and `qwen/qwen3-32b` (fast parsing & stateless baseline).
- **Database:** Local SQLite via Drizzle ORM (`better-sqlite3`) for instant KPI charts, workspace state, and operational records.
- **Document Processing:** `unpdf` (PDF), `mammoth` (DOCX), `papaparse` & `exceljs` (CSV/XLSX), `jszip` (ZIP), `docx` (Word `.docx` export with Clean Client Mode).

## Running Locally

1. **Clone and enter the project directory:**
   ```bash
   cd hyderabad-hackathon-project
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Hindsight Cloud and Groq API keys:
   ```bash
   cp .env.example .env.local
   ```

4. **Push database schema and start the dev server:**
   ```bash
   npx drizzle-kit push
   npm run dev
   ```

5. **Seed the demo workspace:**
   Open `http://localhost:3000` and click **Seed Demo Workspace** (or run `POST /api/seed`) to populate 18 historical B2B deals and 2 incoming Demo RFPs.

## Demo Walkthrough (2-Minute Guide)

1. **Overview (`/`):** Review the pre-seeded Win Rate, Industry breakdown, Top Loss Drivers, and Hindsight Playbook cards.
2. **Qualify an RFP (`/rfp/new`):** Load **Demo RFP A (Meridian Bank)** and run **Analyze Fit with Hindsight**. Inspect the 4-axis Match Score, live web dossier, and `Vanguard Systems` competitor warning.
3. **Compare Stateless vs. Hindsight (`/proposal/[id]`):** Open the Proposal Studio and toggle between `Stateless LLM` and `Hindsight Memory` to see the difference in citations, competitor counter-positioning, and guardrails. Apply a 1-click Deviation Fix and export a clean `.docx`.
4. **Test Live Learning (`/debriefs`):** Log a new Loss Debrief (e.g., losing a HealthTech deal over a 48-hour HIPAA BAA guarantee), watch the 3-step Hindsight pipeline complete, and regenerate a draft to verify the new memory is applied.
5. **Onboard a New Company (`/onboarding`):** Switch workspaces in the left rail, create a new company workspace, upload sample proposals or a CRM CSV, and test the inbound webhook in `/settings/integrations`.
