import { z } from "zod"

import {
  setAdminSession,
  verifyAdminCredentials,
} from "@/lib/admin-auth"
import { jsonError } from "@/lib/api"

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
})

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json())
  if (!parsed.success) return jsonError("Enter a valid email and password.", 400)

  const valid = await verifyAdminCredentials(
    parsed.data.email,
    parsed.data.password,
  )
  if (!valid) return jsonError("Email or password is incorrect.", 401)

  await setAdminSession(parsed.data.email)
  return Response.json({ ok: true })
}
