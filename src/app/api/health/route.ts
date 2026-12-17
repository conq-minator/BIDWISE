import { NextResponse } from "next/server";
import { checkHindsightHealth } from "@/lib/hindsight";
import { checkGroqHealth } from "@/lib/groq";
import { isFirebaseConfigured } from "@/lib/firebase";

export async function GET() {
  const [hindsight, groq] = await Promise.all([
    checkHindsightHealth(),
    checkGroqHealth(),
  ]);
  const firebaseOk = isFirebaseConfigured();

  return NextResponse.json({
    ok: hindsight.ok && groq.ok && firebaseOk,
    timestamp: new Date().toISOString(),
    services: {
      hindsight,
      groq,
      firebase: { ok: firebaseOk },
    },
  });
}
