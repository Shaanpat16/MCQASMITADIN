import { sql } from "drizzle-orm"
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

export const questions = sqliteTable(
  "questions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    prompt: text("prompt").notNull(),
    description: text("description"),
    type: text("type", {
      enum: [
        "single_choice",
        "multiple_choice",
        "free_text",
        "rating",
        "yes_no",
      ],
    }).notNull(),
    optionsJson: text("options_json"),
    settingsJson: text("settings_json").notNull().default("{}"),
    status: text("status", {
      enum: ["draft", "active", "archived"],
    })
      .notNull()
      .default("draft"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    deployedAt: text("deployed_at"),
    archivedAt: text("archived_at"),
  },
  (table) => [
    index("questions_status_idx").on(table.status),
    index("questions_updated_at_idx").on(table.updatedAt),
  ],
)

export const activeQuestionState = sqliteTable(
  "active_question_state",
  {
    id: integer("id").primaryKey(),
    questionId: integer("question_id").references(() => questions.id),
    version: integer("version").notNull().default(0),
    questionPayloadJson: text("question_payload_json"),
    acceptingResponses: integer("accepting_responses", { mode: "boolean" })
      .notNull()
      .default(false),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    check("active_question_state_singleton", sql`${table.id} = 1`),
  ],
)

export const responses = sqliteTable(
  "responses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    clientId: text("client_id").notNull(),
    kioskId: text("kiosk_id"),
    answerJson: text("answer_json").notNull(),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    submittedAt: text("submitted_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("responses_question_client_unique").on(
      table.questionId,
      table.clientId,
    ),
    index("responses_question_id_idx").on(table.questionId),
    index("responses_submitted_at_idx").on(table.submittedAt),
  ],
)

export const responseOptionCounts = sqliteTable(
  "response_option_counts",
  {
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id),
    optionKey: text("option_key").notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.questionId, table.optionKey] }),
  ],
)

export const adminAuditLog = sqliteTable("admin_audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
})

export type QuestionRecord = typeof questions.$inferSelect
export type NewQuestionRecord = typeof questions.$inferInsert
