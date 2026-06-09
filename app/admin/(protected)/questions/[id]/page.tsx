import { notFound } from "next/navigation"

import { QuestionForm } from "@/components/admin/QuestionForm"
import { getQuestion, toPublicQuestion } from "@/db/queries"
import { getLoaderAssets } from "@/lib/server-loader-assets"

export default async function EditQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [question, loaderImages] = await Promise.all([
    getQuestion(Number(id)),
    getLoaderAssets(),
  ])
  if (!question) notFound()

  return (
    <QuestionForm
      question={toPublicQuestion(question)}
      loaderImages={loaderImages}
    />
  )
}
