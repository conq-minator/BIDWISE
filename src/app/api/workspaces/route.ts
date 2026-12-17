import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { ensureWorkspaceBanks, isHindsightConfigured } from "@/lib/hindsight";

const createWorkspaceSchema = z.object({
  name: z.string().min(2),
  offerings: z.string().min(5),
  targetIndustries: z.string().min(2),
  typicalDealRange: z.string().min(2),
  proposalVoice: z.string().default("Executive Consultative"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createWorkspaceSchema.parse(body);

    const baseSlug = parsed.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);
    const uniqueSuffix = crypto.randomBytes(2).toString("hex");
    const slug = `${baseSlug || "company"}-${uniqueSuffix}`;
    const memoryBankId = `mb-${slug}`;
    const knowledgeBankId = `kb-${slug}`;
    const webhookSecret = `bs_wh_${crypto.randomBytes(12).toString("hex")}`;

    let hindsightProvisioned = false;
    let hindsightWarning: string | null = null;

    if (isHindsightConfigured()) {
      try {
        await ensureWorkspaceBanks({
          memoryBankId,
          knowledgeBankId,
          companyName: parsed.name,
          background: `${parsed.offerings} Target industries: ${parsed.targetIndustries}. Typical deal size: ${parsed.typicalDealRange}. Proposal voice: ${parsed.proposalVoice}.`,
        });
        hindsightProvisioned = true;
      } catch (err) {
        hindsightWarning =
          err instanceof Error ? err.message : "Failed to provision Hindsight banks";
      }
    }

    return NextResponse.json({
      ok: true,
      memoryBankId,
      knowledgeBankId,
      webhookSecret,
      hindsightProvisioned,
      hindsightWarning,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Invalid workspace payload",
      },
      { status: 400 }
    );
  }
}
