import Link from "next/link"
import {
  Activity,
  Copy,
  ExternalLink,
  Monitor,
  Plus,
  Radio,
  Smartphone,
} from "lucide-react"

import { EndQuestionButton } from "@/components/admin/QuestionActions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getActiveState, listQuestions } from "@/db/queries"
import { questionPollingEnabled } from "@/lib/server-config"
import { cn } from "@/lib/utils"
import type { PublicQuestion } from "@/lib/questions"

export default async function AdminDashboardPage() {
  const [active, questionRecords] = await Promise.all([
    getActiveState(),
    listQuestions(),
  ])
  const activeQuestion = active.questionPayloadJson
    ? (JSON.parse(active.questionPayloadJson) as PublicQuestion)
    : null
  const activeRecord = questionRecords.find(
    (q) => q.id === activeQuestion?.id
  )
  const totalQuestions = questionRecords.length
  const draftCount = questionRecords.filter((q) => q.status === "draft").length

  return (
    <main className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Control room</p>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        </div>
        <Link href="/admin/questions/new" className={cn(buttonVariants())}>
          <Plus className="mr-1.5 h-4 w-4" />
          New question
        </Link>
      </div>

      {/* Active question hero card */}
      <Card className="marble overflow-hidden rounded-2xl border-0 shadow-lg">
        <CardHeader className="gap-2 pb-2">
          <div className="flex items-center gap-2">
            {activeQuestion ? (
              <Badge className="bg-green-500/20 text-green-300 border-green-500/30">
                <Radio className="mr-1 h-3 w-3 animate-pulse" />
                Live
              </Badge>
            ) : (
              <Badge variant="secondary" className="bg-white/10 text-[var(--stone-foreground)]/60">
                Idle
              </Badge>
            )}
            {activeQuestion && (
              <Badge variant="outline" className="border-[var(--stone-foreground)]/20 text-[var(--stone-foreground)]/70">
                {activeQuestion.type.replaceAll("_", " ")}
              </Badge>
            )}
          </div>
          <CardTitle className="text-2xl text-[var(--stone-foreground)]">
            {activeQuestion?.title ?? "No active question"}
          </CardTitle>
          <CardDescription className="text-[var(--stone-foreground)]/60">
            {activeQuestion?.prompt ?? "Deploy a question from your library when the room is ready."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 pt-2">
          {activeQuestion ? (
            <>
              <EndQuestionButton />
              <Link
                href={`/admin/results?questionId=${activeQuestion.id}`}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "border-[var(--stone-foreground)]/20 text-[var(--stone-foreground)] hover:bg-[var(--stone-foreground)]/10"
                )}
              >
                <Activity className="mr-1.5 h-4 w-4" />
                View results
              </Link>
            </>
          ) : (
            <Link href="/admin/questions" className={cn(buttonVariants({ variant: "outline" }), "border-[var(--stone-foreground)]/20 text-[var(--stone-foreground)] hover:bg-[var(--stone-foreground)]/10")}>
              Browse question library
            </Link>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Response count */}
        <Card>
          <CardHeader>
            <CardDescription>Responses</CardDescription>
            <CardTitle className="text-4xl tabular-nums">
              {Number(activeRecord?.responseCount ?? 0)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Version {active.version} &middot;{" "}
            {active.acceptingResponses ? "Accepting responses" : "Paused"}
          </CardContent>
        </Card>

        {/* Question library stats */}
        <Card>
          <CardHeader>
            <CardDescription>Question library</CardDescription>
            <CardTitle className="text-4xl tabular-nums">{totalQuestions}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {draftCount} draft{draftCount !== 1 ? "s" : ""} ready to deploy
          </CardContent>
        </Card>

        {/* Polling status */}
        <Card>
          <CardHeader>
            <CardDescription>Event readiness</CardDescription>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span className={cn(
                "h-2.5 w-2.5 rounded-full",
                questionPollingEnabled ? "bg-green-500" : "bg-amber-500"
              )} />
              {questionPollingEnabled ? "Auto-polling active" : "Manual refresh only"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {questionPollingEnabled
              ? "Attendee screens update automatically."
              : "Attendees must refresh manually."}
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick links</CardTitle>
          <CardDescription>Share these with your event team.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border p-4">
            <Smartphone className="h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Attendee link</p>
              <p className="truncate text-xs text-muted-foreground">/question</p>
            </div>
            <Link
              href="/question"
              target="_blank"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex items-center gap-3 rounded-xl border p-4">
            <Monitor className="h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Kiosk link</p>
              <p className="truncate text-xs text-muted-foreground">/question?kiosk=main-hall-01</p>
            </div>
            <Link
              href="/question?kiosk=main-hall-01"
              target="_blank"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
