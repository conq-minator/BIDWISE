export type Recommendation = "BID" | "CONDITIONAL_BID" | "NO_BID";

export type MemoryType =
  | "world_fact"
  | "experience"
  | "observation"
  | "mental_model";

export type FreshnessTier = "ACTIVE" | "AGING" | "ARCHIVED";

export interface MatchScoreAxis {
  score: number;
  rationale: string;
  evidence_refs: string[];
}

export interface MatchScoreBreakdown {
  overall_score: number;
  recommendation: Recommendation;
  axes: {
    technical_fit: MatchScoreAxis;
    pricing_alignment: MatchScoreAxis;
    past_win_similarity: MatchScoreAxis;
    risk_coverage: MatchScoreAxis;
  };
  competitor_warnings: Array<{
    competitor: string;
    known_strength: string;
    past_loss_pattern: string;
    recommended_counter: string;
  }>;
  client_dossier: {
    source: "HINDSIGHT_HISTORY" | "PUBLIC_WEB_RESEARCH" | "HYBRID";
    summary: string;
    known_preferences: string[];
    past_interactions_count: number;
    sources?: Array<{ title: string; url: string }>;
  };
}

export interface DeviationAlert {
  id: string;
  section_id: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  issue_title: string;
  explanation: string;
  historical_proof: string;
  suggested_fix: string;
  memory_type: MemoryType;
  resolved?: boolean;
}

export interface ProposalSection {
  section_id: string;
  title: string;
  content_markdown: string;
  citations: Array<{
    source_doc: string;
    excerpt: string;
    relevance_score: number;
    freshness_tier?: FreshnessTier;
  }>;
  applied_memories: Array<{
    text: string;
    memory_type: string;
    score: number;
    timestamp?: string;
  }>;
}

export interface ParsedRfpRequirement {
  category: "Scope" | "Technical" | "Security/Compliance" | "Pricing" | "Timeline";
  requirement: string;
  priority: "MUST_HAVE" | "NICE_TO_HAVE";
}

export interface RecalledMemoryItem {
  id: string;
  text: string;
  type: string;
  score: number;
  timestamp?: string;
  context?: string;
  metadata?: Record<string, unknown>;
}

export interface PlaybookCard {
  id: string;
  title: string;
  industry: string;
  pattern_summary: string;
  evidence_count: number;
  win_rate_impact: string;
  source_type: "mental_model" | "reflect";
}
