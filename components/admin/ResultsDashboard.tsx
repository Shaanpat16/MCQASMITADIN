"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  Gauge,
  MessageSquareText,
  MonitorSmartphone,
  Radio,
  RefreshCw,
  Sparkles,
  UsersRound,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { PublicQuestion } from "@/lib/questions"

type QuestionSummary = PublicQuestion & {
  status: string
  responseCount: number
}

type ResultQuestion = PublicQuestion & {
  status: string
  deployedAt: string | null
  archivedAt: string | null
}

type Results = {
  question: ResultQuestion | null
  total: number
  summary: {
    attendeeResponses: number
    kioskResponses: number
    uniqueKiosks: number
    firstResponseAt: string | null
    lastResponseAt: string | null
    responsesLastFiveMinutes: number
    averageRating: number | null
    averageTextLength: number | null
  }
  counts: { optionKey: string; count: number }[]
  timeline: {
    bucket: string
    interval: "minute" | "hour" | "day"
    count: number
  }[]
  responses: {
    id: number
    answer: unknown
    kioskId: string | null
    submittedAt: string
  }[]
}

const activityChartConfig = {
  responses: {
    label: "Responses",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

function parseDatabaseDate(value: string) {
  if (value.includes("T")) return new Date(value)
  return new Date(`${value.replace(" ", "T")}Z`)
}

function formatTimestamp(value: string | null) {
  if (!value) return "Not yet"
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parseDatabaseDate(value))
}

function formatRelativeTime(value: string | null) {
  if (!value) return "Waiting"

  const diffSec = Math.round(
    (parseDatabaseDate(value).getTime() - Date.now()) / 1000
  )
  const fmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })

  if (Math.abs(diffSec) < 60) return fmt.format(diffSec, "second")
  const diffMin = Math.round(diffSec / 60)
  if (Math.abs(diffMin) < 60) return fmt.format(diffMin, "minute")
  const diffHr = Math.round(diffMin / 60)
  if (Math.abs(diffHr) < 24) return fmt.format(diffHr, "hour")
  return fmt.format(Math.round(diffHr / 24), "day")
}

function formatQuestionType(type: PublicQuestion["type"]) {
  return type.replaceAll("_", " ").replace(/\b\w/g, (l) => l.toUpperCase())
}

function formatBucket(
  value: string,
  interval: Results["timeline"][number]["interval"]
) {
  const date = new Date(value)
  if (interval === "day")
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date)
  if (interval === "hour")
    return new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric" }).format(date)
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date)
}

function ResultsLoading() {
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-3 h-9 w-20" />
            </CardHeader>
            <CardContent><Skeleton className="h-3 w-36" /></CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  )
}

export function ResultsDashboard({
  questions,
  initialQuestionId,
}: {
  questions: QuestionSummary[]
  initialQuestionId?: number
}) {
  const initialId =
    questions.find((q) => q.id === initialQuestionId)?.id ??
    questions[0]?.id ?? 0
  const [questionId, setQuestionId] = useState(initialId)
  const [results, setResults] = useState<Results | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const load = useCallback(async () => {
    if (!questionId) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/admin/results?questionId=${questionId}`,
        { cache: "no-store" }
      )
      if (!res.ok) throw new Error("Results could not be refreshed.")
      setResults((await res.json()) as Results)
      setLastUpdated(new Date())
    } catch (e) {
      setError(e instanceof Error ? e.message : "Results could not be refreshed.")
    } finally {
      setLoading(false)
    }
  }, [questionId])

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0)
    const interval = window.setInterval(() => void load(), 15_000)
    return () => { window.clearTimeout(t); window.clearInterval(interval) }
  }, [load])

  const displayOptions = useMemo(() => {
    if (!results?.question) return []
    if (results.question.type === "yes_no") return [{ key: "yes", label: "Yes" }, { key: "no", label: "No" }]
    if (results.question.type === "rating") {
      const min = results.question.settings.ratingMin ?? 1
      const max = results.question.settings.ratingMax ?? 5
      return Array.from({ length: max - min + 1 }, (_, i) => {
        const v = String(min + i)
        return { key: v, label: v }
      })
    }
    return results.question.options
  }, [results])

  const countMap = useMemo(
    () => new Map(results?.counts.map((c) => [c.optionKey, c.count]) ?? []),
    [results]
  )
  const optionLabelMap = useMemo(
    () => new Map(displayOptions.map((o) => [o.key, o.label])),
    [displayOptions]
  )

  const distribution = displayOptions
    .map((o) => ({ ...o, count: countMap.get(o.key) ?? 0 }))
    .sort((a, b) => b.count - a.count)
  const leadingOption = distribution[0]
  const leadingPct = leadingOption && results?.total
    ? Math.round((leadingOption.count / results.total) * 100) : 0
  const averageSelections =
    results?.question?.type === "multiple_choice" && results.total
      ? results.counts.reduce((s, c) => s + c.count, 0) / results.total
      : null

  const timeline = useMemo(
    () => results?.timeline.map((t) => ({
      ...t, label: formatBucket(t.bucket, t.interval), responses: t.count
    })) ?? [],
    [results]
  )
  const timelineMax = Math.max(1, ...timeline.map((t) => t.responses))

  const secondaryMetric = (() => {
    if (!results?.question) return { value: "—", label: "No question selected" }
    if (results.question.type === "rating" && results.summary.averageRating !== null) {
      return { value: results.summary.averageRating.toFixed(1), label: `Average rating out of ${results.question.settings.ratingMax ?? 5}` }
    }
    if (results.question.type === "free_text" && results.summary.averageTextLength !== null) {
      return { value: Math.round(results.summary.averageTextLength).toString(), label: "Avg characters per answer" }
    }
    if (averageSelections !== null) {
      return { value: averageSelections.toFixed(1), label: "Avg selections per response" }
    }
    return {
      value: leadingOption?.label ?? "—",
      label: leadingOption ? `${leadingPct}% chose the leading answer` : "Waiting for an answer",
    }
  })()

  function formatAnswer(answer: unknown) {
    if (Array.isArray(answer))
      return answer.map((a) => optionLabelMap.get(String(a)) ?? String(a)).join(", ")
    return optionLabelMap.get(String(answer)) ?? String(answer)
  }

  if (questions.length === 0) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardHeader>
          <CardTitle>No questions yet</CardTitle>
          <CardDescription>Create and deploy a question to start collecting results.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="grid gap-5">
      {/* Question selector */}
      <Card className="overflow-visible bg-card/80 shadow-sm backdrop-blur">
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid min-w-0 flex-1 gap-2">
            <label htmlFor="resultQuestion" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Question
            </label>
            <select
              id="resultQuestion"
              value={questionId}
              onChange={(e) => setQuestionId(Number(e.target.value))}
              className="h-11 w-full max-w-xl rounded-lg border border-input bg-background px-3 text-sm font-medium shadow-xs outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/50"
            >
              {questions.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.title} &middot; {q.responseCount} responses
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-1 hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Auto-refreshes every 15s
            </div>
            <Button variant="outline" size="lg" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn(loading && "animate-spin")} />
              Refresh
            </Button>
            <a href={`/api/admin/export?questionId=${questionId}`} className={cn(buttonVariants({ size: "lg" }))}>
              <Download />
              Export CSV
            </a>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <Activity />
          <AlertTitle>Analytics unavailable</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!results ? (
        <ResultsLoading />
      ) : (
        <div className={cn("grid gap-5 transition-opacity", loading && "opacity-70")}>
          {/* KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-primary" />
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <UsersRound className="size-4 text-primary" />
                  Total responses
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums">
                  {results.total.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {results.summary.firstResponseAt
                  ? `Since ${formatTimestamp(results.summary.firstResponseAt)}`
                  : "Ready when your audience is"}
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-chart-2" />
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <Gauge className="size-4 text-chart-2" />
                  Recent pace
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums">
                  {results.summary.responsesLastFiveMinutes}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Responses in the last 5 minutes
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-chart-3" />
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <MonitorSmartphone className="size-4 text-chart-3" />
                  Response sources
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums">
                  {results.summary.attendeeResponses}
                  <span className="ml-2 text-base font-normal text-muted-foreground">attendee</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {results.summary.kioskResponses} via {results.summary.uniqueKiosks} kiosk{results.summary.uniqueKiosks === 1 ? "" : "s"}
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1 bg-chart-4" />
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <Sparkles className="size-4 text-chart-4" />
                  Key signal
                </CardDescription>
                <CardTitle className="line-clamp-1 text-3xl font-semibold">
                  {secondaryMetric.value}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {secondaryMetric.label}
              </CardContent>
            </Card>
          </div>

          {/* Chart + question info */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(19rem,0.8fr)]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  Response activity
                </CardTitle>
                <CardDescription>
                  {timeline.length > 0
                    ? `Grouped by ${timeline[0].interval}`
                    : "Activity appears as responses arrive"}
                </CardDescription>
                <CardAction>
                  <Badge variant="outline"><Radio className="text-emerald-500" />Live</Badge>
                </CardAction>
              </CardHeader>
              <CardContent>
                {timeline.length > 0 ? (
                  <ChartContainer config={activityChartConfig} className="h-64 w-full aspect-auto">
                    <AreaChart accessibilityLayer data={timeline} margin={{ left: -20, right: 8, top: 10 }}>
                      <defs>
                        <linearGradient id="responseActivityFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--color-responses)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--color-responses)" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} />
                      <YAxis allowDecimals={false} domain={[0, timelineMax]} tickCount={Math.min(timelineMax + 1, 5)} tickLine={false} axisLine={false} width={32} />
                      <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                      <Area dataKey="responses" type="monotone" fill="url(#responseActivityFill)" fillOpacity={1} stroke="var(--color-responses)" strokeWidth={2} />
                    </AreaChart>
                  </ChartContainer>
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center">
                    <BarChart3 className="size-8 text-muted-foreground/60" />
                    <div>
                      <p className="font-medium">No activity yet</p>
                      <p className="mt-1 text-sm text-muted-foreground">This chart updates automatically.</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-b from-card to-muted/30">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={results.question?.status === "active" ? "default" : "secondary"} className="capitalize">
                    {results.question?.status ?? "Unknown"}
                  </Badge>
                  {results.question && (
                    <Badge variant="outline">{formatQuestionType(results.question.type)}</Badge>
                  )}
                </div>
                <CardTitle className="pt-2 text-xl">
                  {results.question?.prompt ?? "No question selected"}
                </CardTitle>
                {results.question?.description && (
                  <CardDescription className="leading-6">{results.question.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border bg-background/70 p-3">
                    <p className="text-xs text-muted-foreground">Required</p>
                    <p className="mt-1 flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="size-4 text-primary" />
                      {results.question?.settings.required ? "Yes" : "No"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-background/70 p-3">
                    <p className="text-xs text-muted-foreground">Last response</p>
                    <p className="mt-1 flex items-center gap-1.5 font-medium">
                      <Clock3 className="size-4 text-primary" />
                      {formatRelativeTime(results.summary.lastResponseAt)}
                    </p>
                  </div>
                </div>
                <div className="border-t pt-4 text-xs text-muted-foreground">
                  Last synced{" "}
                  {lastUpdated
                    ? lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })
                    : "just now"}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Distribution */}
          {distribution.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Response distribution</CardTitle>
                <CardDescription>
                  {results.question?.type === "multiple_choice"
                    ? "Share of respondents who selected each answer."
                    : "Ranked view of how the audience answered."}
                </CardDescription>
                {leadingOption?.count ? (
                  <CardAction>
                    <Badge variant="secondary">Leader: {leadingOption.label}</Badge>
                  </CardAction>
                ) : null}
              </CardHeader>
              <CardContent className="grid gap-5">
                {distribution.map((opt, idx) => {
                  const pct = results.total ? Math.round((opt.count / results.total) * 100) : 0
                  return (
                    <div key={opt.key} className="grid gap-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                            idx === 0 && opt.count > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                          )}>
                            {idx + 1}
                          </span>
                          <span className="truncate text-sm font-medium">{opt.label}</span>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="font-semibold tabular-nums">{pct}%</span>
                          <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                            {opt.count} response{opt.count === 1 ? "" : "s"}
                          </span>
                        </div>
                      </div>
                      <Progress
                        value={pct}
                        className={cn(
                          "[&_[data-slot=progress-track]]:h-2",
                          idx > 0 && "[&_[data-slot=progress-indicator]]:bg-primary/55"
                        )}
                      />
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}

          {/* Recent responses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-primary" />
                Recent responses
              </CardTitle>
              <CardDescription>
                Latest {Math.min(results.responses.length, 100)} submissions, newest first.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {results.responses.length > 0 ? (
                <div className="divide-y">
                  {results.responses.slice(0, 12).map((r) => (
                    <div key={r.id} className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <p className={cn("min-w-0 font-medium", results.question?.type !== "free_text" && "truncate")}>
                        {formatAnswer(r.answer)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:justify-end">
                        <Badge variant="outline" className="font-normal">
                          {r.kioskId ? `Kiosk · ${r.kioskId}` : "Attendee device"}
                        </Badge>
                        <time dateTime={r.submittedAt}>{formatTimestamp(r.submittedAt)}</time>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed px-6 py-12 text-center">
                  <MessageSquareText className="mx-auto size-8 text-muted-foreground/60" />
                  <p className="mt-3 font-medium">No responses yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">New submissions will show up here automatically.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
