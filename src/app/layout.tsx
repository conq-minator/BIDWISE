import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/auth-provider";
import { WorkspaceProvider } from "@/components/workspace-context";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BidWise — Persistent-Memory Proposal & RFP Intelligence",
  description:
    "Enterprise B2B Proposal & RFP Intelligence Agent built on Hindsight, Groq, and Firebase. Qualifies RFPs, recommends Bid Leads, drafts grounded proposals, flags strategic deviations, and learns from every win/loss debrief.",
  openGraph: {
    title: "BidWise — Persistent-Memory Proposal & RFP Intelligence",
    description:
      "Dual-bank Hindsight memory, 4-axis Go/No-Go qualification, Stateless vs. Hindsight comparison, and Deviation Guardrails.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "BidWise",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "Persistent-Memory B2B Proposal & RFP Intelligence Agent powered by Hindsight, Groq, and Firebase.",
      url: "https://bidwise-drab.vercel.app/",
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What problem does BidWise solve?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "According to Loopio's RFP Benchmarks, 79% of RFP teams use generative AI yet win rates dropped to 39% because generic LLMs are stateless and forget why past bids lost. BidWise uses Hindsight Dual-Bank Memory to qualify RFPs, counter competitors, catch strategic deviations, and learn from every deal outcome.",
          },
        },
        {
          "@type": "Question",
          name: "How does BidWise use Hindsight?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "BidWise uses Hindsight's Dual-Bank architecture: Knowledge Banks (kb-*) store unmodified winning proposals for exact citations, while Memory Banks (mb-*) retain deal outcomes, competitor loss debriefs, and Deal Owner patterns using recall(), reflect(), and Mental Models so every new win or loss improves the next proposal.",
          },
        },
        {
          "@type": "Question",
          name: "How do I test BidWise right now?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Open https://bidwise-drab.vercel.app/ directly (auto-loads Booz Allen Hamilton ORG-BAH-2026 with 40 real deals from USAspending.gov and Maven CRM), run Demo RFP A on /rfp/new, and toggle Stateless LLM vs. Hindsight Memory in Proposal Studio.",
          },
        },
      ],
    },
  ];

  return (
    <html lang="en">
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="AI Agent Summary" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${inter.className} antialiased`}>
        {/* Server-rendered product summary for non-JS crawlers and AI agents */}
        <section aria-label="BidWise Product Summary" className="sr-only">
          <h1>BidWise — Persistent-Memory Proposal & RFP Intelligence Agent</h1>
          <p>
            BidWise helps B2B sales and presales teams stop losing winnable RFPs by remembering why past deals were won or lost. Unlike stateless AI RFP writers that generate generic boilerplate, BidWise uses Hindsight Dual-Bank Memory (Knowledge Bank + Memory Bank) to qualify bids (Go / Conditional / No-Bid), recommend the best Deal Owner, draft grounded proposals with competitor counter-positioning, flag strategic deviations, and learn from every logged deal outcome.
          </p>
          <ul>
            <li>Demo Workspace: Booz Allen Hamilton (ORG-BAH-2026) — 40 real deals from USAspending.gov and Maven CRM.</li>
            <li>Comparison Mode: Toggle between Stateless LLM and Hindsight Memory in Proposal Studio.</li>
            <li>AI Agent Discovery: /llms.txt, /llms-full.txt, /robots.txt, /api/agent-manifest.</li>
          </ul>
        </section>
        <TooltipProvider>
          <AuthProvider>
            <WorkspaceProvider>
              <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
                <AppShell>{children}</AppShell>
              </Suspense>
            </WorkspaceProvider>
          </AuthProvider>
          <Toaster richColors position="bottom-right" />
        </TooltipProvider>
      </body>
    </html>
  );
}
