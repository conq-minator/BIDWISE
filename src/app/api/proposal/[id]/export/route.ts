import { NextRequest, NextResponse } from "next/server";
import { generateProposalDocx } from "@/lib/export-docx";
import type { DeviationAlert, ProposalSection } from "@/types/bidsight";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title,
      clientName,
      industry,
      dealValue,
      companyName,
      sections,
      alerts = [],
      cleanClientMode = true,
      format = "docx",
    } = body as {
      title: string;
      clientName: string;
      industry: string;
      dealValue: number;
      companyName: string;
      sections: ProposalSection[];
      alerts?: DeviationAlert[];
      cleanClientMode?: boolean;
      format?: "docx" | "md";
    };

    const safeSlug = (clientName || "proposal")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");

    if (format === "md") {
      const md = sections
        .map((s) => `## ${s.title}\n\n${s.content_markdown}`)
        .join("\n\n---\n\n");
      return new NextResponse(md, {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeSlug}-proposal.md"`,
        },
      });
    }

    const buffer = await generateProposalDocx({
      title,
      clientName,
      industry,
      dealValue,
      companyName: companyName || "BidSight Enterprise",
      sections,
      alerts,
      cleanClientMode,
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${safeSlug}-proposal-${
          cleanClientMode ? "client" : "internal"
        }.docx"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Export failed",
      },
      { status: 400 }
    );
  }
}
