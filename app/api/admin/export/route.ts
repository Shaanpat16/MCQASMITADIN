import { client, ensureDatabase } from "@/db"
import { jsonError, requireAdminApi } from "@/lib/api"
import { rowsToCsv } from "@/lib/csv"

export async function GET(request: Request) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)
  await ensureDatabase()

  const questionId = Number(
    new URL(request.url).searchParams.get("questionId"),
  )
  if (!Number.isInteger(questionId) || questionId <= 0) {
    return jsonError("A valid questionId is required.", 400)
  }

  const result = await client.execute({
    sql: `
      SELECT
        r.id,
        r.question_id,
        q.title,
        q.prompt,
        q.type,
        r.answer_json,
        r.kiosk_id,
        r.submitted_at
      FROM responses r
      JOIN questions q ON q.id = r.question_id
      WHERE r.question_id = ?
      ORDER BY r.id
    `,
    args: [questionId],
  })

  const csv = rowsToCsv([
    [
      "response_id",
      "question_id",
      "question_title",
      "prompt",
      "type",
      "answer",
      "kiosk_id",
      "submitted_at",
    ],
    ...result.rows.map((row) => [
      row.id,
      row.question_id,
      row.title,
      row.prompt,
      row.type,
      JSON.parse(String(row.answer_json)),
      row.kiosk_id,
      row.submitted_at,
    ]),
  ])

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="question-${questionId}-responses.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
