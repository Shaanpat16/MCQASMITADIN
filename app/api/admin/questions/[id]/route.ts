import { eq } from "drizzle-orm"

import { db, ensureDatabase } from "@/db"
import { questions } from "@/db/schema"
import { getQuestion, toPublicQuestion } from "@/db/queries"
import { jsonError, requireAdminApi } from "@/lib/api"
import { questionInputSchema } from "@/lib/questions"

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const { id } = await context.params
  const question = await getQuestion(Number(id))
  if (!question) return jsonError("Question not found.", 404)

  return Response.json({
    question: {
      ...toPublicQuestion(question),
      status: question.status,
      updatedAt: question.updatedAt,
      deployedAt: question.deployedAt,
    },
  })
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const { id } = await context.params
  const questionId = Number(id)
  const parsed = questionInputSchema.safeParse(await request.json())
  if (!parsed.success) {
    return jsonError("Question is invalid.", 400, parsed.error.flatten())
  }

  await ensureDatabase()
  const [updated] = await db
    .update(questions)
    .set({
      title: parsed.data.title,
      prompt: parsed.data.prompt,
      description: parsed.data.description || null,
      type: parsed.data.type,
      optionsJson: JSON.stringify(parsed.data.options),
      settingsJson: JSON.stringify(parsed.data.settings),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(questions.id, questionId))
    .returning()

  if (!updated) return jsonError("Question not found.", 404)
  return Response.json({ question: toPublicQuestion(updated) })
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const { id } = await context.params
  await ensureDatabase()

  const [updated] = await db
    .update(questions)
    .set({
      status: "archived",
      archivedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(questions.id, Number(id)))
    .returning({ id: questions.id })

  if (!updated) return jsonError("Question not found.", 404)
  return Response.json({ ok: true })
}
