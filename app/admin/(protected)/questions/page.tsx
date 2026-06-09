import Link from "next/link"
import { FileText, Plus } from "lucide-react"

import {
  ArchiveButton,
  DeployButton,
} from "@/components/admin/QuestionActions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { listQuestions } from "@/db/queries"
import { cn } from "@/lib/utils"

const statusColor: Record<string, string> = {
  active:   "bg-green-500/15 text-green-700 border-green-500/30",
  draft:    "bg-amber-500/15 text-amber-700 border-amber-500/30",
  archived: "bg-muted text-muted-foreground border-border",
}

export default async function QuestionsPage() {
  const questions = await listQuestions()
  const activeCount = questions.filter((q) => q.status === "active").length
  const draftCount = questions.filter((q) => q.status === "draft").length
  const archivedCount = questions.filter((q) => q.status === "archived").length

  return (
    <main className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Question library</p>
          <h1 className="text-3xl font-bold tracking-tight">Questions</h1>
        </div>
        <Link href="/admin/questions/new" className={cn(buttonVariants())}>
          <Plus className="mr-1.5 h-4 w-4" />
          New question
        </Link>
      </div>

      {/* Status summary */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="gap-1.5 px-3 py-1">
          All <span className="text-muted-foreground">{questions.length}</span>
        </Badge>
        <Badge variant="outline" className="gap-1.5 px-3 py-1 border-green-500/30 text-green-700">
          Active <span className="text-muted-foreground">{activeCount}</span>
        </Badge>
        <Badge variant="outline" className="gap-1.5 px-3 py-1 border-amber-500/30 text-amber-700">
          Draft <span className="text-muted-foreground">{draftCount}</span>
        </Badge>
        <Badge variant="outline" className="gap-1.5 px-3 py-1">
          Archived <span className="text-muted-foreground">{archivedCount}</span>
        </Badge>
      </div>

      {questions.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/40" />
            <div>
              <p className="text-lg font-semibold">No questions yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first question to get started.
              </p>
            </div>
            <Link href="/admin/questions/new" className={cn(buttonVariants())}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create question
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {questions.map((question) => (
            <Card key={question.id} className="flex flex-col justify-between">
              <CardHeader className="gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn("capitalize", statusColor[question.status])}
                  >
                    {question.status}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {question.type.replaceAll("_", " ")}
                  </Badge>
                </div>
                <CardTitle className="line-clamp-1 text-base">
                  {question.title}
                </CardTitle>
                <CardDescription className="line-clamp-2 text-sm">
                  {question.prompt}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 pt-0">
                <p className="text-xs text-muted-foreground">
                  {Number(question.responseCount)} response
                  {Number(question.responseCount) !== 1 ? "s" : ""}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/questions/${question.id}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    Edit
                  </Link>
                  {question.status !== "archived" && (
                    <DeployButton
                      questionId={question.id}
                      title={question.title}
                    />
                  )}
                  {question.status === "draft" && (
                    <ArchiveButton questionId={question.id} />
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  )
}
