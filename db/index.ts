import "server-only"

import { createClient, type Client } from "@libsql/client"
import { drizzle } from "drizzle-orm/libsql"

import * as schema from "@/db/schema"

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client
  dbReady?: Promise<void>
}

export const client =
  globalForDb.libsqlClient ??
  createClient({
    url: process.env.TURSO_DATABASE_URL ?? "file:local.db",
    authToken: process.env.TURSO_AUTH_TOKEN,
  })

if (process.env.NODE_ENV !== "production") {
  globalForDb.libsqlClient = client
}

export const db = drizzle(client, { schema })

const schemaSql = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL CHECK (type IN ('single_choice', 'multiple_choice', 'free_text', 'rating', 'yes_no')),
    options_json TEXT,
    settings_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deployed_at TEXT,
    archived_at TEXT
  );

  CREATE INDEX IF NOT EXISTS questions_status_idx ON questions(status);
  CREATE INDEX IF NOT EXISTS questions_updated_at_idx ON questions(updated_at);

  CREATE TABLE IF NOT EXISTS active_question_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    question_id INTEGER,
    version INTEGER NOT NULL DEFAULT 0,
    question_payload_json TEXT,
    accepting_responses INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (question_id) REFERENCES questions(id)
  );

  CREATE TABLE IF NOT EXISTS responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL,
    client_id TEXT NOT NULL,
    kiosk_id TEXT,
    answer_json TEXT NOT NULL,
    user_agent TEXT,
    ip_hash TEXT,
    submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (question_id) REFERENCES questions(id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS responses_question_client_unique
    ON responses(question_id, client_id);
  CREATE INDEX IF NOT EXISTS responses_question_id_idx
    ON responses(question_id);
  CREATE INDEX IF NOT EXISTS responses_submitted_at_idx
    ON responses(submitted_at);

  CREATE TABLE IF NOT EXISTS response_option_counts (
    question_id INTEGER NOT NULL,
    option_key TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (question_id, option_key),
    FOREIGN KEY (question_id) REFERENCES questions(id)
  );

  CREATE TABLE IF NOT EXISTS admin_audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    metadata_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  INSERT INTO active_question_state (
    id, question_id, version, question_payload_json, accepting_responses
  ) VALUES (1, NULL, 0, NULL, 0)
  ON CONFLICT(id) DO NOTHING;
`

export function ensureDatabase() {
  if (!globalForDb.dbReady) {
    globalForDb.dbReady = client.executeMultiple(schemaSql)
  }

  return globalForDb.dbReady
}
