import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces } from "@/db/schema";
import { DEMO_WORKSPACE_ID } from "@/lib/seed-data";
import { recallMemories, isHindsightConfigured } from "@/lib/hindsight";

export async function GET(req: NextRequest) {
  ensureDbSchema();
  const workspaceId =
    req.nextUrl.searchParams.get("workspaceId") || DEMO_WORKSPACE_ID;
  const query = req.nextUrl.searchParams.get("query") || "proposal win loss";
  const typeParam = req.nextUrl.searchParams.get("type");

  const ws = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .get();

  if (!ws) {
    return NextResponse.json(
      { ok: false, error: "Workspace not found" },
      { status: 404 }
    );
  }

  if (!isHindsightConfigured()) {
    return NextResponse.json({
      ok: false,
      memories: [],
      error: "HINDSIGHT_API_KEY not configured",
    });
  }

  const types =
    typeParam && ["world", "experience", "observation"].includes(typeParam)
      ? [typeParam as "world" | "experience" | "observation"]
      : undefined;

  const memories = await recallMemories(ws.memoryBankId, query, {
    types,
    budget: "mid",
  });

  return NextResponse.json({
    ok: true,
    memoryBankId: ws.memoryBankId,
    memories,
  });
}
