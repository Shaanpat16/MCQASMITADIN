import { QuestionClient } from "@/components/question/QuestionClient"
import { questionPollingEnabled } from "@/lib/server-config"
import { getLoaderAssets } from "@/lib/server-loader-assets"

export default async function QuestionPage({
  searchParams,
}: {
  searchParams: Promise<{ kiosk?: string }>
}) {
  const [params, loaderImages] = await Promise.all([
    searchParams,
    getLoaderAssets(),
  ])
  const kioskId = params.kiosk?.trim() || undefined

  return (
    <QuestionClient
      kiosk={Boolean(kioskId)}
      kioskId={kioskId}
      pollingEnabled={questionPollingEnabled}
      loaderImages={loaderImages}
    />
  )
}
