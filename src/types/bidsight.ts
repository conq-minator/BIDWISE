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
  recommended_bid_lead?: {
    dealOwner: string;
    leadEngineer: string;
    rationale: string;
    winRateInVertical?: string;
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

export interface WorkspaceRecord {
  id: string;
  slug: string;
  orgCode: string;
  passcodeHash: string;
  name: string;
  offerings: string;
  targetIndustries: string;
  typicalDealRange: string;
  proposalVoice: string;
  memoryBankId: string;
  knowledgeBankId: string;
  webhookSecret: string;
  ownerUid: string;
  memberUids: string[];
  memberEmails: string[];
  isDemo: boolean;
  cachedPlaybooks: PlaybookCard[];
  playbooksUpdatedAt: string | null;
  dataUpdatedAt?: string | null;
  createdAt: string;
}

export interface DealRecord {
  id: string;
  workspaceId: string;
  dealTitle: string;
  clientName: string;
  clientDomain?: string | null;
  industry: string;
  dealValue: number;
  outcome: "WON" | "LOST";
  winningCompetitor?: string | null;
  primaryReasons: string[];
  pricingModel?: string | null;
  summary: string;
  dealOwner: string;
  leadEngineer: string;
  source?: string;
  closedAt: string;
  isSeed?: boolean;
}

export interface RfpRecord {
  id: string;
  workspaceId: string;
  title: string;
  clientName: string;
  clientDomain?: string | null;
  industry: string;
  dealValue: number;
  knownCompetitor?: string | null;
  dealOwner?: string;
  leadEngineer?: string;
  rawText: string;
  parsedRequirements: ParsedRfpRequirement[];
  matchScore: MatchScoreBreakdown;
  overallScore: number;
  recommendation: Recommendation;
  createdAt: string;
}

export interface DraftRecord {
  id: string; // `${rfpId}_${mode}`
  rfpId: string;
  workspaceId: string;
  mode: "hindsight" | "stateless";
  sections: ProposalSection[];
  recalledMemories: RecalledMemoryItem[];
  trace: string[];
  alerts: DeviationAlert[];
  createdAt: string;
  updatedAt: string;
}

export interface DebriefRecord {
  id: string;
  workspaceId: string;
  dealTitle: string;
  clientName: string;
  industry: string;
  dealValue: number;
  outcome: "WON" | "LOST";
  competitor?: string | null;
  dealOwner: string;
  leadEngineer: string;
  notes: string;
  hindsightMemoryId?: string | null;
  createdAt: string;
}

export interface IngestedDocRecord {
  id: string;
  workspaceId: string;
  filename: string;
  clientName?: string | null;
  industry?: string | null;
  docType: string;
  effectiveDate: string;
  freshnessTier: FreshnessTier;
  piiRedacted: boolean;
  status: "ready" | "pending" | "failed";
  createdAt: string;
}

export interface OwnerStats {
  dealOwner: string;
  won: number;
  lost: number;
  total: number;
  winRate: number;
  strongestVertical: string;
}
