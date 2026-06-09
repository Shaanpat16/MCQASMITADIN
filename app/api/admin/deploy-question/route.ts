import { z } from "zod"

import { client, ensureDatabase } from "@/db"
import { jsonError, requireAdminApi } from "@/lib/api"
import { parseQuestionJson, type PublicQuestion } from "@/lib/questions"

const deploySchema = z.object({ questionId: z.number().int().positive() })

export async function POST(request: Request) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  const parsed = deploySchema.safeParse(await request.json())
  if (!parsed.success) return jsonError("Invalid question ID.", 400)

  await ensureDatabase()
  const transaction = await client.transaction("write")

  try {
    const result = await transaction.execute({
      sql: `
        SELECT id, title, prompt, description, type, options_json, settings_json, status
        FROM questions
        WHERE id = ?
      `,
      args: [parsed.data.questionId],
    })
    const record = result.rows[0]

    if (!record || record.status === "archived") {
      await transaction.rollback()
      return jsonError("Question not found or archived.", 404)
    }

    const publicQuestion: PublicQuestion = {
      id: Number(record.id),
      title: String(record.title),
      prompt: String(record.prompt),
      description:
        typeof record.description === "string" ? record.description : null,
      type: record.type as PublicQuestion["type"],
      ...parseQuestionJson(
        typeof record.options_json === "string" ? record.options_json : null,
        typeof record.settings_json === "string" ? record.settings_json : null,
      ),
    }

    await transaction.batch([
      {
        sql: `
          UPDATE questions
          SET status = 'draft', updated_at = CURRENT_TIMESTAMP
          WHERE status = 'active' AND id != ?
        `,
        args: [publicQuestion.id],
      },
      {
        sql: `
          UPDATE questions
          SET status = 'active',
              deployed_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `,
        args: [publicQuestion.id],
      },
      {
        sql: `
          UPDATE active_question_state
          SET question_id = ?,
              version = version + 1,
              question_payload_json = ?,
              accepting_responses = 1,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = 1
        `,
        args: [publicQuestion.id, JSON.stringify(publicQuestion)],
      },
      {
        sql: `
          INSERT INTO admin_audit_log (
            action, entity_type, entity_id, metadata_json
          ) VALUES ('deploy_question', 'question', ?, ?)
        `,
        args: [
          publicQuestion.id,
          JSON.stringify({ title: publicQuestion.title }),
        ],
      },
    ])

    await transaction.commit()
    return Response.json({ ok: true, question: publicQuestion })
  } catch (error) {
    if (!transaction.closed) await transaction.rollback()
    console.error("Question deployment failed", error)
    return jsonError("Question could not be deployed.", 500)
  } finally {
    transaction.close()
  }
}
