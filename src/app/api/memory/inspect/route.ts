import { NextRequest, NextResponse } from "next/server";
import { recallMemories, isHindsightConfigured } from "@/lib/hindsight";

export async function GET(req: NextRequest) {
  const memoryBankId = req.nextUrl.searchParams.get("memoryBankId");
  const query = req.nextUrl.searchParams.get("query") || "proposal win loss";
  const typeParam = req.nextUrl.searchParams.get("type");

  if (!memoryBankId) {
    return NextResponse.json(
      { ok: false, error: "memoryBankId is required", memories: [] },
      { status: 400 }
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

  const memories = await recallMemories(memoryBankId, query, {
    types,
    budget: "mid",
  });

  return NextResponse.json({
    ok: true,
    memoryBankId,
    memories,
  });
}
