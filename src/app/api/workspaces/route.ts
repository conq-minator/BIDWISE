import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { db, ensureDbSchema } from "@/db";
import { workspaces } from "@/db/schema";
import { DEMO_WORKSPACE, DEMO_WORKSPACE_ID } from "@/lib/seed-data";
import { ensureWorkspaceBanks, isHindsightConfigured } from "@/lib/hindsight";

const createWorkspaceSchema = z.object({
  name: z.string().min(2),
  offerings: z.string().min(5),
  targetIndustries: z.string().min(2),
  typicalDealRange: z.string().min(2),
  proposalVoice: z.string().default("Executive Consultative"),
});

export async function GET() {
  ensureDbSchema();
  let list = db.select().from(workspaces).all();

  if (list.length === 0) {
    db.insert(workspaces)
      .values({
        ...DEMO_WORKSPACE,
        createdAt: new Date().toISOString(),
      })
      .run();
    list = db.select().from(workspaces).all();
  }

  return NextResponse.json({ workspaces: list });
}

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const parsed = createWorkspaceSchema.parse(body);

    const baseSlug = parsed.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 28);
    const uniqueSuffix = crypto.randomBytes(2).toString("hex");
    const slug = `${baseSlug || "company"}-${uniqueSuffix}`;
    const id = `org-${slug}`;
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

    const record = {
      id,
      slug,
      name: parsed.name,
      offerings: parsed.offerings,
      targetIndustries: parsed.targetIndustries,
      typicalDealRange: parsed.typicalDealRange,
      proposalVoice: parsed.proposalVoice,
      memoryBankId,
      knowledgeBankId,
      webhookSecret,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    const existingDemo = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, DEMO_WORKSPACE_ID))
      .get();
    if (!existingDemo) {
      db.insert(workspaces)
        .values({ ...DEMO_WORKSPACE, createdAt: new Date().toISOString() })
        .run();
    }

    db.insert(workspaces).values(record).run();

    return NextResponse.json({
      ok: true,
      workspace: record,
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
