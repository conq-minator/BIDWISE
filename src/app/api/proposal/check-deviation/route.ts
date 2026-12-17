import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recallMemories, isHindsightConfigured } from "@/lib/hindsight";
import { generateStructured, isGroqConfigured } from "@/lib/groq";

const checkSchema = z.object({
  memoryBankId: z.string(),
  industry: z.string(),
  sectionId: z.string(),
  editedContent: z.string(),
});

const liveDeviationSchema = z.object({
  alerts: z.array(
    z.object({
      severity: z.enum(["HIGH", "MEDIUM", "LOW"]),
      issue_title: z.string(),
      explanation: z.string(),
      historical_proof: z.string(),
      suggested_fix: z.string(),
      memory_type: z.enum([
        "observation",
        "experience",
        "mental_model",
        "world_fact",
      ]),
    })
  ),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = checkSchema.parse(body);

    const recalled = isHindsightConfigured()
      ? await recallMemories(
          input.memoryBankId,
          `${input.industry} ${input.sectionId} loss reason guardrail SLA pricing compliance`,
          { budget: "mid" }
        ).catch(() => [])
      : [];

    if (!isGroqConfigured()) {
      return NextResponse.json({ ok: true, alerts: [] });
    }

    const checkRes = await generateStructured({
      schema: liveDeviationSchema,
      model: "primary",
      system:
        "Audit this edited proposal section against Hindsight loss patterns. Return [] if no strategic risk is present.",
      prompt: `INDUSTRY: ${input.industry}
SECTION: ${input.sectionId}
EDITED CONTENT:\n${input.editedContent}

HINDSIGHT MEMORIES:\n${recalled.map((m) => `[${m.type}] ${m.text}`).join("\n")}`,
    });

    return NextResponse.json({
      ok: true,
      alerts: checkRes.alerts.map((a) => ({
        ...a,
        id: `alert-${crypto.randomUUID()}`,
        section_id: input.sectionId,
        resolved: false,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Deviation check failed",
      },
      { status: 400 }
    );
  }
}
