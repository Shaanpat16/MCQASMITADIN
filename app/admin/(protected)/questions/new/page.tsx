import { QuestionForm } from "@/components/admin/QuestionForm"
import { getLoaderAssets } from "@/lib/server-loader-assets"

export default async function NewQuestionPage() {
  const loaderImages = await getLoaderAssets()

  return <QuestionForm loaderImages={loaderImages} />
}
