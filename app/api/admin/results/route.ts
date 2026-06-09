import { client, ensureDatabase } from "@/db"
import { jsonError, requireAdminApi } from "@/lib/api"
import { parseQuestionJson } from "@/lib/questions"

export async function GET(request: Request) {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)
  await ensureDatabase()

  const questionIdParam = new URL(request.url).searchParams.get("questionId")
  let questionId = questionIdParam ? Number(questionIdParam) : null

  if (!questionId) {
    const active = await client.execute(
      "SELECT question_id FROM active_question_state WHERE id = 1",
    )
    questionId = active.rows[0]?.question_id
      ? Number(active.rows[0].question_id)
      : null
  }

  if (!questionId) {
    return Response.json({
      question: null,
      total: 0,
      summary: {
        attendeeResponses: 0,
        kioskResponses: 0,
        uniqueKiosks: 0,
        firstResponseAt: null,
        lastResponseAt: null,
        responsesLastFiveMinutes: 0,
        averageRating: null,
        averageTextLength: null,
      },
      counts: [],
      timeline: [],
      responses: [],
    })
  }

  const [
    questionResult,
    summaryResult,
    countsResult,
    responsesResult,
    timelineResult,
  ] =
    await Promise.all([
      client.execute({
        sql: `
          SELECT
            id,
            title,
            prompt,
            description,
            type,
            options_json,
            settings_json,
            status,
            deployed_at,
            archived_at
          FROM questions WHERE id = ?
        `,
        args: [questionId],
      }),
      client.execute({
        sql: `
          SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN kiosk_id IS NULL THEN 1 ELSE 0 END) AS attendee_responses,
            SUM(CASE WHEN kiosk_id IS NOT NULL THEN 1 ELSE 0 END) AS kiosk_responses,
            COUNT(DISTINCT kiosk_id) AS unique_kiosks,
            MIN(submitted_at) AS first_response_at,
            MAX(submitted_at) AS last_response_at,
            SUM(
              CASE
                WHEN submitted_at >= datetime('now', '-5 minutes') THEN 1
                ELSE 0
              END
            ) AS responses_last_five_minutes,
            AVG(
              CASE
                WHEN json_type(answer_json) IN ('integer', 'real')
                  THEN CAST(json_extract(answer_json, '$') AS REAL)
                ELSE NULL
              END
            ) AS average_rating,
            AVG(
              CASE
                WHEN json_type(answer_json) = 'text'
                  THEN length(CAST(json_extract(answer_json, '$') AS TEXT))
                ELSE NULL
              END
            ) AS average_text_length
          FROM responses
          WHERE question_id = ?
        `,
        args: [questionId],
      }),
      client.execute({
        sql: `
          SELECT option_key, count
          FROM response_option_counts
          WHERE question_id = ?
          ORDER BY count DESC
        `,
        args: [questionId],
      }),
      client.execute({
        sql: `
          SELECT id, answer_json, kiosk_id, submitted_at
          FROM responses
          WHERE question_id = ?
          ORDER BY id DESC
          LIMIT 100
        `,
        args: [questionId],
      }),
      client.execute({
        sql: `
          WITH bounds AS (
            SELECT
              MIN(submitted_at) AS first_response,
              MAX(submitted_at) AS last_response
            FROM responses
            WHERE question_id = ?
          ),
          bucketed AS (
            SELECT
              CASE
                WHEN (
                  julianday(bounds.last_response) -
                  julianday(bounds.first_response)
                ) * 24 <= 2
                  THEN strftime('%Y-%m-%dT%H:%M:00Z', responses.submitted_at)
                WHEN (
                  julianday(bounds.last_response) -
                  julianday(bounds.first_response)
                ) * 24 <= 72
                  THEN strftime('%Y-%m-%dT%H:00:00Z', responses.submitted_at)
                ELSE strftime('%Y-%m-%dT00:00:00Z', responses.submitted_at)
              END AS bucket,
              CASE
                WHEN (
                  julianday(bounds.last_response) -
                  julianday(bounds.first_response)
                ) * 24 <= 2 THEN 'minute'
                WHEN (
                  julianday(bounds.last_response) -
                  julianday(bounds.first_response)
                ) * 24 <= 72 THEN 'hour'
                ELSE 'day'
              END AS interval
            FROM responses
            CROSS JOIN bounds
            WHERE responses.question_id = ?
          ),
          recent_buckets AS (
            SELECT bucket, interval, COUNT(*) AS count
            FROM bucketed
            GROUP BY bucket, interval
            ORDER BY bucket DESC
            LIMIT 48
          )
          SELECT bucket, interval, count
          FROM recent_buckets
          ORDER BY bucket
        `,
        args: [questionId, questionId],
      }),
    ])

  const record = questionResult.rows[0]
  if (!record) return jsonError("Question not found.", 404)

  return Response.json({
    question: {
      id: Number(record.id),
      title: String(record.title),
      prompt: String(record.prompt),
      description:
        typeof record.description === "string" ? record.description : null,
      type: String(record.type),
      status: String(record.status),
      deployedAt:
        typeof record.deployed_at === "string" ? record.deployed_at : null,
      archivedAt:
        typeof record.archived_at === "string" ? record.archived_at : null,
      ...parseQuestionJson(
        typeof record.options_json === "string" ? record.options_json : null,
        typeof record.settings_json === "string" ? record.settings_json : null,
      ),
    },
    total: Number(summaryResult.rows[0]?.total ?? 0),
    summary: {
      attendeeResponses: Number(
        summaryResult.rows[0]?.attendee_responses ?? 0,
      ),
      kioskResponses: Number(summaryResult.rows[0]?.kiosk_responses ?? 0),
      uniqueKiosks: Number(summaryResult.rows[0]?.unique_kiosks ?? 0),
      firstResponseAt:
        typeof summaryResult.rows[0]?.first_response_at === "string"
          ? summaryResult.rows[0].first_response_at
          : null,
      lastResponseAt:
        typeof summaryResult.rows[0]?.last_response_at === "string"
          ? summaryResult.rows[0].last_response_at
          : null,
      responsesLastFiveMinutes: Number(
        summaryResult.rows[0]?.responses_last_five_minutes ?? 0,
      ),
      averageRating:
        summaryResult.rows[0]?.average_rating == null
          ? null
          : Number(summaryResult.rows[0].average_rating),
      averageTextLength:
        summaryResult.rows[0]?.average_text_length == null
          ? null
          : Number(summaryResult.rows[0].average_text_length),
    },
    counts: countsResult.rows.map((row) => ({
      optionKey: String(row.option_key),
      count: Number(row.count),
    })),
    timeline: timelineResult.rows.map((row) => ({
      bucket: String(row.bucket),
      interval: String(row.interval),
      count: Number(row.count),
    })),
    responses: responsesResult.rows.map((row) => ({
      id: Number(row.id),
      answer: JSON.parse(String(row.answer_json)),
      kioskId: typeof row.kiosk_id === "string" ? row.kiosk_id : null,
      submittedAt: String(row.submitted_at),
    })),
  })
}
