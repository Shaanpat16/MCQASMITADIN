import "server-only"

import { desc, eq, sql } from "drizzle-orm"

import { db, ensureDatabase } from "@/db"
import { activeQuestionState, questions, responses } from "@/db/schema"
import {
  parseQuestionJson,
  type PublicQuestion,
  type QuestionType,
} from "@/lib/questions"

export function toPublicQuestion(record: {
  id: number
  title: string
  prompt: string
  description: string | null
  type: QuestionType
  optionsJson: string | null
  settingsJson: string | null
}): PublicQuestion {
  const parsed = parseQuestionJson(record.optionsJson, record.settingsJson)

  return {
    id: record.id,
    title: record.title,
    prompt: record.prompt,
    description: record.description,
    type: record.type,
    ...parsed,
  }
}

export async function getQuestion(id: number) {
  await ensureDatabase()
  const [question] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .limit(1)

  return question ?? null
}

export async function listQuestions() {
  await ensureDatabase()

  return db
    .select({
      id: questions.id,
      title: questions.title,
      prompt: questions.prompt,
      description: questions.description,
      type: questions.type,
      optionsJson: questions.optionsJson,
      settingsJson: questions.settingsJson,
      status: questions.status,
      createdAt: questions.createdAt,
      updatedAt: questions.updatedAt,
      deployedAt: questions.deployedAt,
      responseCount: sql<number>`count(${responses.id})`,
    })
    .from(questions)
    .leftJoin(responses, eq(responses.questionId, questions.id))
    .groupBy(questions.id)
    .orderBy(desc(questions.updatedAt))
}

export async function getActiveState() {
  await ensureDatabase()
  const [state] = await db
    .select()
    .from(activeQuestionState)
    .where(eq(activeQuestionState.id, 1))
    .limit(1)

  return state
}
