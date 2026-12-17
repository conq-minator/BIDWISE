import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  offerings: text("offerings").notNull(),
  targetIndustries: text("target_industries").notNull(),
  typicalDealRange: text("typical_deal_range").notNull(),
  proposalVoice: text("proposal_voice").notNull().default("Executive Consultative"),
  memoryBankId: text("memory_bank_id").notNull(),
  knowledgeBankId: text("knowledge_bank_id").notNull(),
  webhookSecret: text("webhook_secret").notNull(),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const deals = sqliteTable("deals", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  dealTitle: text("deal_title").notNull(),
  clientName: text("client_name").notNull(),
  clientDomain: text("client_domain"),
  industry: text("industry").notNull(),
  dealValue: real("deal_value").notNull(),
  outcome: text("outcome").notNull(), // "WON" | "LOST"
  winningCompetitor: text("winning_competitor"),
  primaryReasons: text("primary_reasons").notNull(), // JSON array of strings
  pricingModel: text("pricing_model"),
  summary: text("summary").notNull(),
  closedAt: text("closed_at").notNull(),
  isSeed: integer("is_seed", { mode: "boolean" }).notNull().default(false),
});

export const rfps = sqliteTable("rfps", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  clientName: text("client_name").notNull(),
  clientDomain: text("client_domain"),
  industry: text("industry").notNull(),
  dealValue: real("deal_value").notNull(),
  knownCompetitor: text("known_competitor"),
  rawText: text("raw_text").notNull(),
  parsedRequirementsJson: text("parsed_requirements_json").notNull(),
  matchScoreJson: text("match_score_json").notNull(),
  overallScore: integer("overall_score").notNull(),
  recommendation: text("recommendation").notNull(), // "BID" | "CONDITIONAL_BID" | "NO_BID"
  createdAt: text("created_at").notNull(),
});

export const drafts = sqliteTable("drafts", {
  id: text("id").primaryKey(),
  rfpId: text("rfp_id")
    .notNull()
    .references(() => rfps.id, { onDelete: "cascade" }),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  mode: text("mode").notNull(), // "hindsight" | "stateless"
  sectionsJson: text("sections_json").notNull(),
  recalledMemoriesJson: text("recalled_memories_json").notNull(),
  traceJson: text("trace_json").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const deviationAlerts = sqliteTable("deviation_alerts", {
  id: text("id").primaryKey(),
  rfpId: text("rfp_id")
    .notNull()
    .references(() => rfps.id, { onDelete: "cascade" }),
  draftId: text("draft_id")
    .notNull()
    .references(() => drafts.id, { onDelete: "cascade" }),
  sectionId: text("section_id").notNull(),
  severity: text("severity").notNull(), // "HIGH" | "MEDIUM" | "LOW"
  issueTitle: text("issue_title").notNull(),
  explanation: text("explanation").notNull(),
  historicalProof: text("historical_proof").notNull(),
  suggestedFix: text("suggested_fix").notNull(),
  memoryType: text("memory_type").notNull(),
  resolved: integer("resolved", { mode: "boolean" }).notNull().default(false),
});

export const debriefs = sqliteTable("debriefs", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  dealTitle: text("deal_title").notNull(),
  clientName: text("client_name").notNull(),
  industry: text("industry").notNull(),
  dealValue: real("deal_value").notNull(),
  outcome: text("outcome").notNull(), // "WON" | "LOST"
  competitor: text("competitor"),
  notes: text("notes").notNull(),
  hindsightMemoryId: text("hindsight_memory_id"),
  createdAt: text("created_at").notNull(),
});

export const ingestedDocs = sqliteTable("ingested_docs", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  clientName: text("client_name"),
  industry: text("industry"),
  docType: text("doc_type").notNull(),
  effectiveDate: text("effective_date").notNull(),
  freshnessTier: text("freshness_tier").notNull(), // "ACTIVE" | "AGING" | "ARCHIVED"
  piiRedacted: integer("pii_redacted", { mode: "boolean" }).notNull().default(true),
  status: text("status").notNull(), // "ready" | "pending" | "failed"
  createdAt: text("created_at").notNull(),
});
