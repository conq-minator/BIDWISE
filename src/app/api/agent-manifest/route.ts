import { NextResponse } from "next/server";
import { checkHindsightHealth } from "@/lib/hindsight";
import { checkGroqHealth } from "@/lib/groq";
import { isFirebaseConfigured } from "@/lib/firebase";

export async function GET() {
  const [hindsight, groq] = await Promise.all([
    checkHindsightHealth(),
    checkGroqHealth(),
  ]);

  return NextResponse.json({
    name: "BidWise",
    tagline:
      "Persistent-Memory B2B Proposal & RFP Intelligence Agent built on Hindsight, Groq, and Firebase.",
    problem_solved:
      "79% of RFP teams use stateless generative AI, yet win rates dropped to 39% (Loopio 2026) because generic LLMs forget why past bids lost, which competitors beat them, and which pricing/compliance structures win.",
    usps: [
      "Dual-Bank Hindsight Architecture (kb-* Knowledge Bank for exact citations + mb-* Memory Bank for win/loss debriefs and Mental Models)",
      "4-Axis Go / No-Go Qualification + Hindsight-powered Recommended Bid Lead",
      "Side-by-side Stateless LLM vs. Hindsight Memory comparison toggle in Proposal Studio",
      "Strategic Deviation Guardrails with 1-click fixes backed by historical loss proof",
      "Closed-Loop Learning: logging a deal outcome retains an Experience and refreshes Mental Models",
      "Multi-Organization Isolation gated by Project ID (orgCode) + SHA-256 Passcode + Firestore memberUids rules",
      "Cache-First Firestore persistence (zero redundant LLM calls on page reload)",
      "Plug-and-Play Onboarding (PDF/DOCX/ZIP with PII redaction, AI CRM CSV mapper, Slack/email paste, inbound webhook)",
    ],
    demo_workspaces: [
      {
        name: "Booz Allen Hamilton",
        orgCode: "ORG-BAH-2026",
        passcode: "bidsight-demo",
        data_provenance: "15 USAspending.gov federal awards + Maven CRM sales_pipeline.csv + 11 pattern debriefs",
      },
      {
        name: "Accenture Federal Services",
        orgCode: "ORG-AFS-2026",
        passcode: "afs-2026",
        data_provenance: "10 USAspending.gov federal awards + 2 competitive loss debriefs",
      },
    ],
    routes: {
      ui: ["/", "/rfp/new", "/proposal", "/proposal/[id]", "/debriefs", "/onboarding", "/org-access", "/settings/integrations"],
      agent_docs: ["/llms.txt", "/llms-full.txt", "/api/agent-manifest"],
      api: [
        "/api/health",
        "/api/rfp/analyze",
        "/api/proposal/generate",
        "/api/proposal/check-deviation",
        "/api/proposal/[id]/export",
        "/api/deals/debrief",
        "/api/memory/inspect",
        "/api/dashboard/playbooks",
        "/api/workspaces",
        "/api/seed",
        "/api/ingest/files/preview",
        "/api/ingest/files/commit",
        "/api/ingest/crm/map",
        "/api/ingest/crm/commit",
        "/api/ingest/notes",
        "/api/integrations/webhook/crm",
      ],
    },
    live_status: {
      hindsight: hindsight.ok,
      groq: groq.ok,
      firebase: isFirebaseConfigured(),
    },
  });
}
