import { NextRequest, NextResponse } from "next/server";
import { fetchPlaybookCards, isHindsightConfigured } from "@/lib/hindsight";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const memoryBankId = body?.memoryBankId as string | undefined;
    if (!memoryBankId) {
      return NextResponse.json(
        { ok: false, error: "memoryBankId is required" },
        { status: 400 }
      );
    }

    if (!isHindsightConfigured()) {
      return NextResponse.json({ ok: true, playbooks: [] });
    }

    const playbooks = await fetchPlaybookCards(memoryBankId);
    return NextResponse.json({ ok: true, playbooks });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to fetch playbooks",
      },
      { status: 500 }
    );
  }
}
