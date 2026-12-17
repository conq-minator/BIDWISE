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
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "BidWise",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "Persistent-Memory B2B Proposal & RFP Intelligence Agent powered by Hindsight, Groq, and Firebase.",
    url: "/",
  };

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
