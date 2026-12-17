import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ensureDbSchema } from "@/db";
import { workspaces, rfps } from "@/db/schema";
import { DEMO_WORKSPACE_ID } from "@/lib/seed-data";
import {
  recallMemories,
  reflectOnBank,
  isHindsightConfigured,
} from "@/lib/hindsight";
import {
  generateStructured,
  researchCompanyWithGroq,
  isGroqConfigured,
} from "@/lib/groq";
import type { RecalledMemoryItem } from "@/types/bidsight";

const analyzeInputSchema = z.object({
  workspaceId: z.string().default(DEMO_WORKSPACE_ID),
  title: z.string().min(2),
  clientName: z.string().min(2),
  clientDomain: z.string().optional().nullable(),
  industry: z.string().min(2),
  dealValue: z.number().positive(),
  knownCompetitor: z.string().optional().nullable(),
  rawText: z.string().min(20),
});

const parsedRequirementsSchema = z.object({
  requirements: z.array(
    z.object({
      category: z.enum([
        "Scope",
        "Technical",
        "Security/Compliance",
        "Pricing",
        "Timeline",
      ]),
      requirement: z.string(),
      priority: z.enum(["MUST_HAVE", "NICE_TO_HAVE"]),
    })
  ),
});

const matchScoreSchema = z.object({
  overall_score: z.number().min(0).max(100),
  recommendation: z.enum(["BID", "CONDITIONAL_BID", "NO_BID"]),
  axes: z.object({
    technical_fit: z.object({
      score: z.number().min(0).max(100),
      rationale: z.string(),
      evidence_refs: z.array(z.string()),
    }),
    pricing_alignment: z.object({
      score: z.number().min(0).max(100),
      rationale: z.string(),
      evidence_refs: z.array(z.string()),
    }),
    past_win_similarity: z.object({
      score: z.number().min(0).max(100),
      rationale: z.string(),
      evidence_refs: z.array(z.string()),
    }),
    risk_coverage: z.object({
      score: z.number().min(0).max(100),
      rationale: z.string(),
      evidence_refs: z.array(z.string()),
    }),
  }),
  competitor_warnings: z.array(
    z.object({
      competitor: z.string(),
      known_strength: z.string(),
      past_loss_pattern: z.string(),
      recommended_counter: z.string(),
    })
  ),
  client_dossier: z.object({
    source: z.enum(["HINDSIGHT_HISTORY", "PUBLIC_WEB_RESEARCH", "HYBRID"]),
    summary: z.string(),
    known_preferences: z.array(z.string()),
    past_interactions_count: z.number(),
  }),
});

export async function POST(req: NextRequest) {
  ensureDbSchema();
  try {
    const body = await req.json();
    const input = analyzeInputSchema.parse(body);

    const ws = db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, input.workspaceId))
      .get();

    if (!ws) {
      return NextResponse.json(
        { ok: false, error: "Workspace not found" },
        { status: 404 }
      );
    }

    const trace: string[] = [];

    // 1. Parse RFP requirements using fast model (qwen/qwen3-32b)
    let parsedRequirements: z.infer<typeof parsedRequirementsSchema>["requirements"] = [];
    if (isGroqConfigured()) {
      const reqRes = await generateStructured({
        schema: parsedRequirementsSchema,
        model: "fast",
        system:
          "Extract structured RFP requirements grouped into Scope, Technical, Security/Compliance, Pricing, and Timeline.",
        prompt: input.rawText.slice(0, 6000),
      });
      parsedRequirements = reqRes.requirements;
    }
    trace.push(`Parsed ${parsedRequirements.length} RFP requirements`);

    // 2. Recall Hindsight memories (client history, industry patterns, competitor debriefs)
    let recalledMemories: RecalledMemoryItem[] = [];
    let clientMemories: RecalledMemoryItem[] = [];
    let reflectionSummary = "";

    if (isHindsightConfigured()) {
      const [industryMems, clientMems, compMems] = await Promise.all([
        recallMemories(
          ws.memoryBankId,
          `${input.industry} proposal win loss pricing compliance timeline`,
          { budget: "mid" }
        ).catch(() => []),
        recallMemories(ws.memoryBankId, input.clientName, {
          budget: "low",
        }).catch(() => []),
        input.knownCompetitor
          ? recallMemories(
              ws.memoryBankId,
              `${input.knownCompetitor} competitor loss counter`,
              { budget: "mid" }
            ).catch(() => [])
          : Promise.resolve([]),
      ]);

      clientMemories = clientMems.filter((m) =>
        m.text.toLowerCase().includes(input.clientName.toLowerCase())
      );

      const seen = new Set<string>();
      for (const m of [...clientMemories, ...compMems, ...industryMems]) {
        if (!seen.has(m.text)) {
          seen.add(m.text);
          recalledMemories.push(m);
        }
      }
      recalledMemories = recalledMemories.slice(0, 14);
      trace.push(`Recalled ${recalledMemories.length} Hindsight memories`);

      const reflectRes = await reflectOnBank(
        ws.memoryBankId,
        `Evaluate bid fit for "${input.title}" from ${input.clientName} (${input.industry}, $${input.dealValue.toLocaleString()})${
          input.knownCompetitor ? ` against ${input.knownCompetitor}` : ""
        }. Identify past win/loss patterns, pricing risks, compliance placement rules, and whether this is a BID, CONDITIONAL_BID, or NO_BID.`,
        { budget: "mid" }
      ).catch(() => null);
      reflectionSummary = reflectRes?.text || "";
    }

    // 3. Public company enrichment via Groq browser_search if client has 0 internal records
    let webResearch: {
      summary: string;
      signals: string[];
      sources: Array<{ title: string; url: string }>;
    } | null = null;

    if (clientMemories.length === 0) {
      webResearch = await researchCompanyWithGroq({
        companyName: input.clientName,
        clientDomain: input.clientDomain,
        industry: input.industry,
      });
      trace.push(`Ran live public web research on ${input.clientName} via browser_search`);
    } else {
      trace.push(`Loaded ${clientMemories.length} internal Hindsight records for ${input.clientName}`);
    }

    // 4. Score 4-axis Match Score via Groq primary model (openai/gpt-oss-120b)
    if (!isGroqConfigured()) {
      return NextResponse.json(
        { ok: false, error: "GROQ_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const rawScore = await generateStructured({
      schema: matchScoreSchema,
      model: "primary",
      system: `You are BidSight's RFP Qualification Engine for ${ws.name}.
Evaluate the incoming RFP strictly using the provided Hindsight memories, reflection synthesis, and public company briefing.
Never invent past deals or speculate about vendor headcount growth.
If the RFP has impossible timelines (e.g. 3 weeks for legacy on-prem), severe penalty clauses, or low margin below typical deal range (${ws.typicalDealRange}), recommend NO_BID with a low overall_score (<45).`,
      prompt: `COMPANY OFFERINGS: ${ws.offerings}
TYPICAL DEAL RANGE: ${ws.typicalDealRange}

INCOMING RFP:
Title: ${input.title}
Client: ${input.clientName} (${input.clientDomain || "domain unknown"})
Industry: ${input.industry}
Value: $${input.dealValue.toLocaleString()}
Known Competitor: ${input.knownCompetitor || "None specified"}

PARSED REQUIREMENTS:
${JSON.stringify(parsedRequirements, null, 2)}

HINDSIGHT RECALLED MEMORIES:
${recalledMemories.map((m, i) => `${i + 1}. [${m.type}] ${m.text}`).join("\n") || "None"}

HINDSIGHT REFLECTION SYNTHESIS:
${reflectionSummary || "None"}

${
  webResearch
    ? `PUBLIC WEB RESEARCH (${input.clientName}):\n${webResearch.summary}\nSignals: ${webResearch.signals.join("; ")}`
    : ""
}`,
    });

    const matchScore = {
      ...rawScore,
      client_dossier: {
        ...rawScore.client_dossier,
        source:
          clientMemories.length > 0 && webResearch
            ? ("HYBRID" as const)
            : clientMemories.length > 0
            ? ("HINDSIGHT_HISTORY" as const)
            : ("PUBLIC_WEB_RESEARCH" as const),
        past_interactions_count: clientMemories.length,
        sources: webResearch?.sources || [],
      },
    };

    trace.push(`Computed Match Score: ${matchScore.overall_score}/100 (${matchScore.recommendation})`);

    const rfpId = `rfp-${crypto.randomUUID()}`;
    db.insert(rfps)
      .values({
        id: rfpId,
        workspaceId: ws.id,
        title: input.title,
        clientName: input.clientName,
        clientDomain: input.clientDomain ?? null,
        industry: input.industry,
        dealValue: input.dealValue,
        knownCompetitor: input.knownCompetitor ?? null,
        rawText: input.rawText,
        parsedRequirementsJson: JSON.stringify(parsedRequirements),
        matchScoreJson: JSON.stringify(matchScore),
        overallScore: Math.round(matchScore.overall_score),
        recommendation: matchScore.recommendation,
        createdAt: new Date().toISOString(),
      })
      .run();

    return NextResponse.json({
      ok: true,
      rfpId,
      matchScore,
      parsedRequirements,
      recalledMemories,
      trace,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "RFP analysis failed",
      },
      { status: 400 }
    );
  }
}
