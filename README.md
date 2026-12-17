# BidWise — Persistent-Memory Proposal & RFP Intelligence

**Live App:** https://bidwise-drab.vercel.app  
**AI Agent Discovery:** [llms.txt](https://bidwise-drab.vercel.app/llms.txt) · [Agent Manifest JSON](https://bidwise-drab.vercel.app/api/agent-manifest)

BidWise is an enterprise B2B Proposal & RFP Intelligence Agent built on **Hindsight**, **Groq**, and **Firebase**. It helps sales and presales teams qualify incoming RFPs, recommend the strongest Bid Lead, draft grounded proposals with competitor counter-positioning, catch risky omissions before submission, and learn automatically from every win or loss.

---

## Why BidWise Works (In Plain English)

When a company receives a Request for Proposal (RFP), the sales and engineering team spends days—often an entire week—writing a 20-page response. Even when teams use ChatGPT or generic AI tools, **they still keep losing for the exact same reasons**:

1. **Generic AI has amnesia:** It writes smooth-sounding paragraphs, but it does not remember that your last three FinTech deals were lost because you quoted a rigid upfront price instead of a 2-week paid discovery phase, or that a rival like `Vanguard Systems` always offers a 30-day sandbox pilot.
2. **Teams chase unwinnable deals:** Without checking past outcomes, teams waste 30+ hours writing proposals for low-margin or impossible-deadline RFPs they should have declined on day one.
3. **Lessons get lost in Slack and email:** When a deal is lost, the real reason sits in a rep's head or a chat thread—and the same mistake repeats next quarter.

### How BidWise Solves It (Step by Step)

1. **Checks Your Memory Before Writing (`/rfp/new`):** When you upload a new RFP, BidWise looks up your past wins, losses, and competitor debriefs in Hindsight—and runs a quick public web check on new prospects—to give a clear **BID / CONDITIONAL-BID / NO-BID** score and recommend which **Deal Owner** and **Solutions Architect** have the highest win rate in that industry.
2. **Writes From Proven Wins, Not Guesswork (`/proposal/[id]`):** BidWise pulls exact approved passages from your **Knowledge Bank** (past winning proposals) and injects lessons from your **Memory Bank** (such as countering a competitor's pilot offer or putting HIPAA compliance on page 1). You can flip a single switch to compare a **Stateless LLM** draft against the **Hindsight Memory** draft side by side.
3. **Catches Mistakes Before You Send:** Deviation Guardrails flag risky omissions backed by real historical proof and let you apply a 1-click fix before exporting a clean Word (`.docx`) file for the client.
4. **Gets Smarter After Every Deal (`/debriefs`):** Whenever your team logs whether a deal Won or Lost, BidWise stores that experience in Hindsight and updates your company's Playbooks automatically—so the very next proposal adapts immediately.

---

## How Hindsight Fits In

Most AI proposal tools rely on plain vector search or one-off prompts. They can pull a paragraph that looks similar, but they have no way of knowing whether that pricing table or compliance section actually helped win or lose past deals.

BidWise uses **Hindsight** (`https://api.hindsight.ai`) as its persistent memory layer across the entire workflow:

- **Knowledge Banks (`kb-*`) keep source material intact:** Past winning proposals, technical appendices, and SLA terms are ingested into a Hindsight Knowledge Bank so drafts cite exact approved passages rather than rewriting them from memory.
- **Memory Banks (`mb-*`) track what actually happened:** Deal outcomes, client preferences, Deal Owner performance, and competitor loss debriefs are stored via `retain()` and `retainBatch()` with their original timestamps.
- **Multi-signal `recall()` and `reflect()`:** When a new RFP arrives, Hindsight retrieves relevant past experiences, observations, and competitor gaps across semantic, keyword, entity, and temporal channels—and synthesizes them into live Playbook Mental Models.
- **Immediate closed-loop learning:** Logging a new win or loss in `/debriefs` retains that experience into Hindsight and refreshes the industry's Mental Model, so the next proposal draft immediately reflects the new lesson.

---

## Real-World Industry Evidence (Why This Problem Matters)

The pain BidWise solves is documented across B2B presales benchmarks:

- **The "AI Paradox" (39% Win Rate Despite 79% AI Adoption):** According to **Loopio's RFP Response Trends & Benchmarks Report** (developed with APMP, surveying 1,500+ organizations), teams submit an average of **166 RFPs per year** and spend **33 hours per RFP**, yet average win rates fell to **39%** even though **79% of RFP teams already use generative AI**. Generic AI produces boilerplate faster, saturating buyers with identical-sounding proposals while failing to fix underlying knowledge and strategy gaps.
  - Reference: [Loopio RFP Trends & Benchmarks](https://www.loopio.com/blog/rfp-trends-benchmarks/)
- **Go/No-Go Discipline Separates Winners:** Presales research shows **71% of high-win-rate teams** enforce a formal Go/No-Go checkpoint before committing engineering hours, avoiding "reactive bidding" on wired or low-fit deals.
  - Reference: [Loopio — How to Build a Go/No-Go Process](https://www.loopio.com/blog/go-no-go-process/) · [HeyIris — Improving RFP Win Rates](https://www.heyiris.ai/blog/rfp-win-rates)
- **Closing the Loop with Win/Loss Debriefs:** B2B win/loss analysis studies emphasize that capturing structured buyer objections—rather than blaming "price"—and feeding them directly back into qualification and proposal playbooks is what turns lost bids into future wins.
  - Reference: [Loopio — Win/Loss Analysis Guide](https://www.loopio.com/blog/win-loss-analysis/)

---

## Plugging In Your Own Company Data

Teams can onboard an isolated workspace in `/onboarding` without writing code:

- **Organization Access Gate (`/org-access`):** Each company workspace is isolated by a Project ID (`orgCode`) and salted SHA-256 Passcode, enforced by Firebase `firestore.rules` (`memberUids`).
- **Bulk Proposal Upload:** Drop `.pdf`, `.docx`, `.md`, `.txt`, or `.zip` folders. BidWise extracts text, flags scanned PDFs, runs optional PII redaction, auto-tags metadata, and ingests raw documents into your Knowledge Bank.
- **CRM CSV / Excel Auto-Mapper:** Upload any Salesforce, HubSpot, or custom `.csv`/`.xlsx` export. An LLM auto-maps arbitrary columns (including `Deal Owner` and `Solutions Architect`) and retains deals with original timestamps.
- **Slack / Email Debrief Paste & Live Webhooks:** Paste raw `#wins-and-losses` threads or connect HubSpot/Salesforce/Zapier to `POST /api/integrations/webhook/crm`.

---

## Architecture & Tech Stack

- **Frontend:** Next.js 16.5.3 (App Router, TypeScript, Turbopack), React 19.3.1, Tailwind CSS v4.3, shadcn/ui, Recharts, Lucide icons.
- **Auth & Operational Store:** Firebase Auth + Cloud Firestore (`firebase@13.5.1`) with Cache-First draft (`drafts/${rfpId}_${mode}`) and playbook (`workspaces.cachedPlaybooks`) loading so page reloads trigger zero redundant LLM calls.
- **Agent Memory:** `@vectorize-io/hindsight-client` (`https://api.hindsight.ai`) Dual-Bank architecture (`mb-*` Memory Bank + `kb-*` Knowledge Bank) strictly inside server `/api/*` routes.
- **LLM Inference:** Vercel AI SDK (`ai` + `@ai-sdk/groq`) with `openai/gpt-oss-120b` (structured outputs + server-side `browser_search`) and `openai/gpt-oss-20b` (fast parsing & stateless baseline).
- **Document Processing & Export:** `unpdf`, `mammoth`, `papaparse`, `exceljs`, `jszip`, `docx` (Word `.docx` export with Clean Client Copy vs. Internal Review Copy).

---

## Pre-Loaded Real-Company Demo Workspaces

Open https://bidwise-drab.vercel.app directly (no login wall—auto-loads **Booz Allen Hamilton**), or switch organizations via **Join Existing Organization** on `/org-access`:

1. **Booz Allen Hamilton** — Project ID: `ORG-BAH-2026` · Passcode: `bidsight-demo`
   - Populated with 15 real federal IT/cyber/AI awards from **USAspending.gov**, 14 real pipeline records from **Maven CRM (`sales_pipeline.csv`)**, and 11 structured win/loss pattern debriefs.
2. **Accenture Federal Services** — Project ID: `ORG-AFS-2026` · Passcode: `afs-2026`
   - Populated with 10 real federal modernization awards from **USAspending.gov** + 2 competitive debriefs to demonstrate strict multi-organization isolation.

---

## Running Locally

1. **Clone and enter the repository:**
   ```bash
   git clone https://github.com/conq-minator/hyderabad-hackathon-project.git
   cd hyderabad-hackathon-project
   npm install
   ```

2. **Configure `.env.local`:**
   Copy `.env.example` to `.env.local` and set `HINDSIGHT_API_URL=https://api.hindsight.ai`, `HINDSIGHT_API_KEY`, `GROQ_API_KEY`, and your 6 `NEXT_PUBLIC_FIREBASE_*` keys.

3. **Start the dev server:**
   ```bash
   npm run dev
   ```
