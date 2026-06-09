import { db, ensureDatabase } from "@/db"
import { questions } from "@/db/schema"
import { listQuestions, toPublicQuestion } from "@/db/queries"
import { jsonError, requireAdminApi } from "@/lib/api"
import { questionInputSchema } from "@/lib/questions"

export async function GET() {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const records = await listQuestions()
  return Response.json({
    questions: records.map((record) => ({
      ...toPublicQuestion(record),
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      deployedAt: record.deployedAt,
      responseCount: Number(record.responseCount),
    })),
  })
}

export async function POST(request: Request) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const parsed = questionInputSchema.safeParse(await request.json())
  if (!parsed.success) {
    return jsonError("Question is invalid.", 400, parsed.error.flatten())
  }

  await ensureDatabase()
  const [created] = await db
    .insert(questions)
    .values({
      title: parsed.data.title,
      prompt: parsed.data.prompt,
      description: parsed.data.description || null,
      type: parsed.data.type,
      optionsJson: JSON.stringify(parsed.data.options),
      settingsJson: JSON.stringify(parsed.data.settings),
    })
    .returning()

  return Response.json(
    { question: toPublicQuestion(created) },
    { status: 201 },
  )
}
