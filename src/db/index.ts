import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";

const dbPath = process.env.DATABASE_URL
  ? process.env.DATABASE_URL.replace(/^file:/, "")
  : path.join(process.cwd(), "bidsight.db");

const globalForDb = globalThis as unknown as {
  sqlite: Database.Database | undefined;
};

export const sqlite =
  globalForDb.sqlite ?? new Database(dbPath);

if (process.env.NODE_ENV !== "production") {
  globalForDb.sqlite = sqlite;
}

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

let initialized = false;

export function ensureDbSchema() {
  if (initialized) return;
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      offerings TEXT NOT NULL,
      target_industries TEXT NOT NULL,
      typical_deal_range TEXT NOT NULL,
      proposal_voice TEXT NOT NULL DEFAULT 'Executive Consultative',
      memory_bank_id TEXT NOT NULL,
      knowledge_bank_id TEXT NOT NULL,
      webhook_secret TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      deal_title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_domain TEXT,
      industry TEXT NOT NULL,
      deal_value REAL NOT NULL,
      outcome TEXT NOT NULL,
      winning_competitor TEXT,
      primary_reasons TEXT NOT NULL,
      pricing_model TEXT,
      summary TEXT NOT NULL,
      closed_at TEXT NOT NULL,
      is_seed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS rfps (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_domain TEXT,
      industry TEXT NOT NULL,
      deal_value REAL NOT NULL,
      known_competitor TEXT,
      raw_text TEXT NOT NULL,
      parsed_requirements_json TEXT NOT NULL,
      match_score_json TEXT NOT NULL,
      overall_score INTEGER NOT NULL,
      recommendation TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      rfp_id TEXT NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      sections_json TEXT NOT NULL,
      recalled_memories_json TEXT NOT NULL,
      trace_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deviation_alerts (
      id TEXT PRIMARY KEY,
      rfp_id TEXT NOT NULL REFERENCES rfps(id) ON DELETE CASCADE,
      draft_id TEXT NOT NULL REFERENCES drafts(id) ON DELETE CASCADE,
      section_id TEXT NOT NULL,
      severity TEXT NOT NULL,
      issue_title TEXT NOT NULL,
      explanation TEXT NOT NULL,
      historical_proof TEXT NOT NULL,
      suggested_fix TEXT NOT NULL,
      memory_type TEXT NOT NULL,
      resolved INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS debriefs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      deal_title TEXT NOT NULL,
      client_name TEXT NOT NULL,
      industry TEXT NOT NULL,
      deal_value REAL NOT NULL,
      outcome TEXT NOT NULL,
      competitor TEXT,
      notes TEXT NOT NULL,
      hindsight_memory_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ingested_docs (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      client_name TEXT,
      industry TEXT,
      doc_type TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      freshness_tier TEXT NOT NULL,
      pii_redacted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  initialized = true;
}
