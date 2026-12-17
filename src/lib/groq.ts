import { generateObject, generateText } from "ai";
import { groq } from "@ai-sdk/groq";
import { z } from "zod";

export const PRIMARY_MODEL_ID = "openai/gpt-oss-120b";
export const FAST_MODEL_ID = "qwen/qwen3-32b";

export function isGroqConfigured(): boolean {
  const key = process.env.GROQ_API_KEY || "";
  return Boolean(key && !key.includes("your_"));
}

export async function generateStructured<T extends z.ZodTypeAny>(params: {
  schema: T;
  system: string;
  prompt: string;
  model?: "primary" | "fast";
  useBrowserSearch?: boolean;
}): Promise<z.infer<T>> {
  const modelId = params.model === "fast" ? FAST_MODEL_ID : PRIMARY_MODEL_ID;

  const attempt = async (extraPrompt?: string) => {
    const result = await generateObject({
      model: groq(modelId),
      schema: params.schema,
      system: params.system,
      prompt: extraPrompt
        ? `${params.prompt}\n\nIMPORTANT REPAIR INSTRUCTION: ${extraPrompt}`
        : params.prompt,
      providerOptions: {
        groq: {
          structuredOutputs: true,
          strictJsonSchema: true,
          serviceTier: "auto",
          ...(modelId === PRIMARY_MODEL_ID
            ? { reasoningEffort: "medium" }
            : {}),
        },
      },
    });
    return result.object as z.infer<T>;
  };

  try {
    return await attempt();
  } catch (firstError) {
    // Single-retry repair handler as required by Layer 2 LLM Output Guardrail
    const message =
      firstError instanceof Error ? firstError.message : String(firstError);
    return await attempt(
      `Previous response failed schema validation (${message}). Return strictly valid JSON matching the exact schema.`
    );
  }
}

export async function researchCompanyWithGroq(params: {
  companyName: string;
  clientDomain?: string | null;
  industry: string;
}): Promise<{
  summary: string;
  signals: string[];
  sources: Array<{ title: string; url: string }>;
}> {
  if (!isGroqConfigured()) {
    return {
      summary:
        "Groq API key not configured — relying strictly on Hindsight internal memory.",
      signals: [],
      sources: [],
    };
  }

  try {
    const result = await generateText({
      model: groq(PRIMARY_MODEL_ID),
      tools: {
        browser_search: groq.tools.browserSearch({}),
      },
      prompt: `Search for public information about the company "${params.companyName}"${
        params.clientDomain ? ` (domain: ${params.clientDomain})` : ""
      } in the ${params.industry} industry.
Return a concise 4-bullet company briefing covering:
1. Core business & recent news/funding
2. Technology & cloud/engineering initiatives
3. Regulatory & compliance posture
4. Public strategic priorities relevant to an enterprise software/services RFP.
Do NOT perform personal background checks on individuals. Only report company-level facts.`,
      providerOptions: {
        groq: {
          serviceTier: "auto",
          reasoningEffort: "low",
        },
      },
    });

    const text = result.text || "";
    const bullets = text
      .split("\n")
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((l) => l.length > 15)
      .slice(0, 4);

    const sources: Array<{ title: string; url: string }> = [];
    if (Array.isArray(result.sources)) {
      for (const s of result.sources) {
        if ("url" in s && typeof s.url === "string") {
          sources.push({
            title: ("title" in s && typeof s.title === "string" ? s.title : s.url),
            url: s.url,
          });
        }
      }
    }

    return {
      summary: text.slice(0, 600) || `Public research completed for ${params.companyName}.`,
      signals: bullets,
      sources: sources.slice(0, 5),
    };
  } catch (err) {
    return {
      summary: `Public web research unavailable (${
        err instanceof Error ? err.message : "unknown error"
      }) — relying on Hindsight internal memory.`,
      signals: [],
      sources: [],
    };
  }
}

export async function checkGroqHealth() {
  if (!isGroqConfigured()) {
    return { ok: false, configured: false, error: "GROQ_API_KEY not set" };
  }
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    });
    if (!res.ok) {
      return { ok: false, configured: true, error: `HTTP ${res.status}` };
    }
    return { ok: true, configured: true, error: null };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : "Groq unreachable",
    };
  }
}
