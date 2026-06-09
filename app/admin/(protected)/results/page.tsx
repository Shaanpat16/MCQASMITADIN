import { ResultsDashboard } from "@/components/admin/ResultsDashboard"
import { listQuestions, toPublicQuestion } from "@/db/queries"

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ questionId?: string }>
}) {
  const [records, params] = await Promise.all([listQuestions(), searchParams])

  return (
    <main className="grid gap-6">
      <div>
        <p className="text-sm font-medium text-primary">Audience intelligence</p>
        <h1 className="text-3xl font-bold tracking-tight">Results</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track participation, spot the leading answer, and watch responses arrive in real time.
        </p>
      </div>
      <ResultsDashboard
        questions={records.map((record) => ({
          ...toPublicQuestion(record),
          status: record.status,
          responseCount: Number(record.responseCount),
        }))}
        initialQuestionId={
          params.questionId ? Number(params.questionId) : undefined
        }
      />
    </main>
  )
}
