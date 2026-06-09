import { getActiveState } from "@/db/queries"
import { noStoreHeaders } from "@/lib/api"
import type { PublicQuestion } from "@/lib/questions"

export async function GET(request: Request) {
  const state = await getActiveState()
  const clientVersion = new URL(request.url).searchParams.get("version")

  if (
    clientVersion !== null &&
    Number(clientVersion) === state.version
  ) {
    return new Response(null, { status: 204, headers: noStoreHeaders })
  }

  return Response.json(
    {
      version: state.version,
      acceptingResponses: state.acceptingResponses,
      updatedAt: state.updatedAt,
      question: state.questionPayloadJson
        ? (JSON.parse(state.questionPayloadJson) as PublicQuestion)
        : null,
    },
    { headers: noStoreHeaders },
  )
}
