import { NextResponse } from "next/server";
import { ensureDbSchema, db } from "@/db";
import { workspaces } from "@/db/schema";
import { checkHindsightHealth } from "@/lib/hindsight";
import { checkGroqHealth } from "@/lib/groq";

export async function GET() {
  ensureDbSchema();
  const [hindsight, groq] = await Promise.all([
    checkHindsightHealth(),
    checkGroqHealth(),
  ]);

  const workspaceCount = db.select().from(workspaces).all().length;

  return NextResponse.json({
    ok: hindsight.ok && groq.ok,
    timestamp: new Date().toISOString(),
    services: {
      hindsight,
      groq,
      sqlite: { ok: true, workspaceCount },
    },
  });
}
