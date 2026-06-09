import { client, ensureDatabase } from "@/db"
import { jsonError, noStoreHeaders } from "@/lib/api"
import {
  countableOptionKeys,
  responseInputSchema,
  type PublicQuestion,
  validateAnswer,
} from "@/lib/questions"

export async function POST(request: Request) {
  await ensureDatabase()

  const parsed = responseInputSchema.safeParse(await request.json())
  if (!parsed.success) {
    return jsonError("Invalid response payload.", 400, parsed.error.flatten())
  }

  const transaction = await client.transaction("write")

  try {
    const activeResult = await transaction.execute({
      sql: `
        SELECT question_id, question_payload_json, accepting_responses
        FROM active_question_state
        WHERE id = 1
      `,
      args: [],
    })
    const active = activeResult.rows[0]

    if (
      !active ||
      Number(active.question_id) !== parsed.data.questionId ||
      !Boolean(active.accepting_responses) ||
      typeof active.question_payload_json !== "string"
    ) {
      await transaction.rollback()
      return jsonError("The active question changed.", 409)
    }

    const question = JSON.parse(
      active.question_payload_json,
    ) as PublicQuestion
    const answer = validateAnswer(question, parsed.data.answer)

    if (answer === undefined) {
      await transaction.rollback()
      return jsonError("Answer is not valid for this question.", 400)
    }

    const inserted = await transaction.execute({
      sql: `
        INSERT INTO responses (
          question_id, client_id, kiosk_id, answer_json, user_agent
        ) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(question_id, client_id) DO NOTHING
      `,
      args: [
        parsed.data.questionId,
        parsed.data.clientId,
        parsed.data.kioskId ?? null,
        JSON.stringify(answer),
        request.headers.get("user-agent"),
      ],
    })

    if (inserted.rowsAffected === 0) {
      await transaction.rollback()
      return Response.json(
        { ok: true, duplicate: true },
        { headers: noStoreHeaders },
      )
    }

    for (const optionKey of countableOptionKeys(question, answer)) {
      await transaction.execute({
        sql: `
          INSERT INTO response_option_counts (
            question_id, option_key, count, updated_at
          ) VALUES (?, ?, 1, CURRENT_TIMESTAMP)
          ON CONFLICT(question_id, option_key)
          DO UPDATE SET
            count = count + 1,
            updated_at = CURRENT_TIMESTAMP
        `,
        args: [question.id, optionKey],
      })
    }

    await transaction.commit()
    return Response.json({ ok: true, duplicate: false })
  } catch (error) {
    if (!transaction.closed) await transaction.rollback()
    console.error("Response submission failed", error)
    return jsonError("Response could not be saved.", 500)
  } finally {
    transaction.close()
  }
}
