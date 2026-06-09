import { getAdminSession } from "@/lib/admin-auth"

export const noStoreHeaders = {
  "Cache-Control": "no-store, max-age=0",
}

export function jsonError(message: string, status: number, details?: unknown) {
  return Response.json(
    { error: message, details },
    { status, headers: noStoreHeaders },
  )
}

export async function requireAdminApi() {
  return Boolean(await getAdminSession())
}
