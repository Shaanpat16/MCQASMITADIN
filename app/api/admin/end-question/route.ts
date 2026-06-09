import { client, ensureDatabase } from "@/db"
import { jsonError, requireAdminApi } from "@/lib/api"

export async function POST() {
  if (!(await requireAdminApi())) return jsonError("Unauthorized.", 401)

  await ensureDatabase()
  await client.batch(
    [
      {
        sql: `
          UPDATE questions
          SET status = 'draft', updated_at = CURRENT_TIMESTAMP
          WHERE status = 'active'
        `,
        args: [],
      },
      {
        sql: `
          UPDATE active_question_state
          SET question_id = NULL,
              version = version + 1,
              question_payload_json = NULL,
              accepting_responses = 0,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = 1
        `,
        args: [],
      },
      {
        sql: `
          INSERT INTO admin_audit_log (action, entity_type)
          VALUES ('end_question', 'question')
        `,
        args: [],
      },
    ],
    "write",
  )

  return Response.json({ ok: true })
}
