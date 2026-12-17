import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WorkspaceProvider } from "@/components/workspace-context";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BidSight — Persistent-Memory Proposal & RFP Intelligence",
  description:
    "Enterprise B2B Proposal & RFP Intelligence Agent built on Hindsight.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`}>
        <TooltipProvider>
          <WorkspaceProvider>
            <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </WorkspaceProvider>
          <Toaster richColors position="bottom-right" />
        </TooltipProvider>
      </body>
    </html>
  );
}
