import { createClient } from "@libsql/client"
import "dotenv/config"

const client = createClient({
  url: process.env.TURSO_DATABASE_URL ?? "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN,
})

await client.execute(`
  INSERT INTO active_question_state (
    id, question_id, version, question_payload_json, accepting_responses
  ) VALUES (1, NULL, 0, NULL, 0)
  ON CONFLICT(id) DO NOTHING
`)

client.close()
console.log("Seeded active_question_state.")
