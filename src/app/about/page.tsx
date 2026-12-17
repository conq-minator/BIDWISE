import React from "react";
import Link from "next/link";
import {
  BrainCircuit,
  ShieldCheck,
  Target,
  SplitSquareHorizontal,
  BookOpenCheck,
  Building2,
  ExternalLink,
  ArrowRight,
} from "lucide-react";

export const metadata = {
  title: "How BidWise Works — Architecture, Evidence & Feature Breakdown",
  description:
    "Detailed breakdown of BidWise: Dual-Bank Hindsight Memory, 4-Axis Go/No-Go Qualification, Recommended Bid Lead, Deviation Guardrails, and verified 2026 RFP industry benchmarks.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-8">
      <header className="space-y-3 border-b border-zinc-200 pb-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700">
          <BrainCircuit className="h-3.5 w-3.5" />
          BidWise · Persistent-Memory Proposal & RFP Intelligence
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">
          Why Stateless AI RFP Writers Fail — And How BidWise Solves It
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-600">
          BidWise is an enterprise B2B Proposal & RFP Intelligence Agent built on{" "}
          <strong>Hindsight</strong>, <strong>Groq</strong>, and{" "}
          <strong>Firebase</strong>. Instead of generating generic boilerplate from scratch, BidWise builds a compounding institutional memory of past wins, losses, competitor counter-tactics, and Deal Ownership performance.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
          >
            Open Live Dashboard <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/rfp/new"
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Test Demo RFP A (Meridian Bank)
          </Link>
        </div>
      </header>

      {/* Industry Research & Citations */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-900">
          1. Real-World Industry Evidence (The &ldquo;AI Paradox&rdquo;)
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="text-2xl font-bold text-zinc-900">39% Win Rate</div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600">
              Organizations submit ~166 RFPs/year and spend 33 hours per RFP, yet win rates fell to 39% even with 79% using generative AI.
            </p>
            <a
              href="https://www.loopio.com/blog/rfp-trends-benchmarks/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
            >
              Loopio & APMP Benchmarks <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="text-2xl font-bold text-zinc-900">71% Go/No-Go</div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600">
              71% of high-win-rate teams enforce strict Go/No-Go qualification before committing presales engineering hours.
            </p>
            <a
              href="https://www.loopio.com/blog/go-no-go-process/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
            >
              Loopio Go/No-Go Guide <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <div className="text-2xl font-bold text-zinc-900">Closed-Loop</div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600">
              Capturing structured buyer objections in post-deal debriefs—and feeding them back into scoring—turns lost bids into future wins.
            </p>
            <a
              href="https://www.loopio.com/blog/win-loss-analysis/"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
            >
              Win/Loss Analysis Framework <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </section>

      {/* How Hindsight Powers BidWise */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-900">
          2. How Hindsight Powers BidWise
        </h2>
        <div className="rounded-lg border border-zinc-200 bg-white p-5 text-xs leading-relaxed text-zinc-700 space-y-3">
          <p>
            Standard RAG or chat history only matches similar words—it cannot tell the difference between a clause that appeared in three losing bids and one that closed a $200k deal. BidWise uses <strong>Hindsight</strong> (<code>https://api.hindsight.ai</code>) as its persistent memory layer so the system actually learns from outcomes over time.
          </p>
          <div className="grid gap-3 pt-1 md:grid-cols-3">
            <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
              <div className="font-semibold text-zinc-900">Dual-Bank Separation</div>
              <p className="mt-1 text-zinc-600">
                Approved winning proposals and SLAs stay unmodified in a <strong>Knowledge Bank</strong> (<code>kb-*</code>) for exact citations, while deal debriefs and competitor tactics live in a <strong>Memory Bank</strong> (<code>mb-*</code>).
              </p>
            </div>
            <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
              <div className="font-semibold text-zinc-900">TEMPR Recall &amp; Reflect</div>
              <p className="mt-1 text-zinc-600">
                Before drafting, <code>recall()</code> pulls relevant experiences, world facts, and observations across semantic, keyword, entity, and temporal signals, while <code>reflect()</code> synthesizes them into Playbook Mental Models.
              </p>
            </div>
            <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
              <div className="font-semibold text-zinc-900">Closed-Loop Adaptation</div>
              <p className="mt-1 text-zinc-600">
                Every time a team logs a win or loss in <code>/debriefs</code>, <code>retain()</code> stores the new experience and refreshes the industry&apos;s Mental Model—so the very next draft avoids repeating the mistake.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Route-by-Route Feature Breakdown */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-900">
          3. Complete Website & Workflow Breakdown
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <Target className="h-4 w-4 text-emerald-600" />
              Overview Dashboard (<code>/</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              Displays real-time Win Rate, Win vs. Loss by Industry, Ranked Loss Drivers, Active Deals & Win Rate by Owner, and Cache-First Hindsight Mental Model Playbooks. Pre-loaded with 40 real deals from USAspending.gov and Maven CRM for Booz Allen Hamilton (<code>ORG-BAH-2026</code>).
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <Target className="h-4 w-4 text-zinc-800" />
              New RFP Intake & Qualification (<code>/rfp/new</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              Parses uploaded PDF/DOCX/Markdown RFPs, recalls Hindsight history, runs live public company research via Groq <code>browser_search</code> for new prospects, computes a 4-axis Match Score (BID / CONDITIONAL-BID / NO-BID), warns on known competitors, and recommends the strongest Bid Lead.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <SplitSquareHorizontal className="h-4 w-4 text-zinc-800" />
              Split-Screen Proposal Studio (<code>/proposal/[id]</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              Features a live <strong>Stateless LLM vs. Hindsight Memory</strong> toggle, Knowledge Bank source citations, Winning Blueprint Deviation Alert Cards with 1-click fixes, formatted Markdown preview + live edit mode, Right-Pane Memory Inspector, and Word (<code>.docx</code>) export in Clean Client Copy or Internal Review mode.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <BookOpenCheck className="h-4 w-4 text-zinc-800" />
              Deal Outcomes & Live Learning (<code>/debriefs</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              Logs Won/Lost outcomes with Deal Owner & Solutions Architect attribution. Every submission executes a 3-step Hindsight pipeline (Retain Experience → Consolidate Observations → Refresh Mental Models) and invalidates cached playbooks.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <Building2 className="h-4 w-4 text-zinc-800" />
              Plug-and-Play Onboarding (<code>/onboarding</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              3-step wizard for any new company: (1) Provision isolated Hindsight banks + Project ID & Passcode, (2) Bulk upload PDF/DOCX/MD/ZIP proposals with automatic PII redaction & freshness tiering, (3) AI auto-map CRM CSV/XLSX exports or paste Slack/email post-mortems.
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-zinc-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Multi-Org Isolation & Security (<code>/org-access</code> & <code>/settings/integrations</code>)
            </div>
            <p className="mt-1.5 leading-relaxed text-zinc-600">
              Organizations are isolated by Project ID (<code>orgCode</code>) and salted SHA-256 Passcode, enforced by Firebase <code>firestore.rules</code> (<code>memberUids</code>). Hindsight and Groq API keys stay strictly inside server-side <code>/api/*</code> routes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
