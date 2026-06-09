"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Check, RefreshCw, AlertTriangle, Inbox } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { QuestionLoader } from "@/components/question/QuestionLoader"
import { QuestionRenderer } from "@/components/question/QuestionRenderer"
import type { LoaderAsset } from "@/lib/loader-assets"
import { cn } from "@/lib/utils"
import type { PublicQuestion } from "@/lib/questions"

type CurrentQuestionResponse = {
  version: number
  acceptingResponses: boolean
  question: PublicQuestion | null
}

type ViewState = "loading" | "question" | "thanks" | "empty" | "error"

type Props = {
  kiosk?: boolean
  kioskId?: string
  pollingEnabled?: boolean
  loaderImages?: LoaderAsset[]
}

const pollInterval = Number(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS ?? 10000)
const kioskResetDelayMs = 5_000
const PARTICLE_COUNT = 18

function makeClientId(prefix = "client") {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2)}_${Date.now()}`
}

function getClientId() {
  const key = "convention_qa_client_id"
  const existing = localStorage.getItem(key)
  if (existing) return existing
  const next = makeClientId()
  localStorage.setItem(key, next)
  return next
}

function preloadLoaderImage(src: string) {
  return new Promise<boolean>((resolve) => {
    const image = new window.Image()
    image.onload = () => resolve(true)
    image.onerror = () => resolve(false)
    image.src = src
    if (image.complete) resolve(image.naturalWidth > 0)
  })
}

function Particles() {
  const particles = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => {
        const angle = (Math.PI * 2 * i) / PARTICLE_COUNT + (Math.random() - 0.5) * 0.6
        const dist = 50 + Math.random() * 60
        return {
          id: i,
          size: 5 + Math.random() * 7,
          tx: `${Math.cos(angle) * dist}px`,
          ty: `${Math.sin(angle) * dist}px`,
          delay: `${Math.random() * 0.18}s`,
        }
      }),
    []
  )

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {particles.map((p) => (
        <span
          key={p.id}
          className="particle"
          style={
            {
              width: p.size,
              height: p.size,
              "--tx": p.tx,
              "--ty": p.ty,
              "--delay": p.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

const fadeVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" as const } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.25, ease: "easeIn" as const } },
}

export function QuestionClient({
  kiosk = false,
  kioskId,
  pollingEnabled = true,
  loaderImages = [],
}: Props) {
  const reduceMotion = useReducedMotion()
  const [state, setState] = useState<CurrentQuestionResponse | null>(null)
  const [answer, setAnswer] = useState<unknown>(null)
  const [submittedQuestionId, setSubmittedQuestionId] = useState<number | null>(null)
  const [connectionStatus, setConnectionStatus] = useState<"loading" | "ready" | "checking" | "error">("loading")
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [activeLoader, setActiveLoader] = useState<LoaderAsset | null>(null)
  const [loaderRunId, setLoaderRunId] = useState(0)
  const [showParticles, setShowParticles] = useState(false)
  const versionRef = useRef(-1)
  const questionIdRef = useRef<number | null>(null)
  const kioskResetTimeoutRef = useRef<number | null>(null)
  const loaderByFilename = useMemo(
    () => new Map(loaderImages.map((loader) => [loader.filename, loader])),
    [loaderImages]
  )

  const question = state?.question ?? null
  const submitted = Boolean(question && submittedQuestionId === question.id)

  const viewState: ViewState = (() => {
    if (connectionStatus === "loading") return "loading"
    if (connectionStatus === "error" && !question) return "error"
    if (!question) return "empty"
    if (submitted) return "thanks"
    return "question"
  })()

  const clearKioskResetTimeout = useCallback(() => {
    if (kioskResetTimeoutRef.current === null) return
    window.clearTimeout(kioskResetTimeoutRef.current)
    kioskResetTimeoutRef.current = null
  }, [])

  const poll = useCallback(
    async (force = false) => {
      try {
        setConnectionStatus((c) => (c === "loading" ? "loading" : "checking"))
        const version = force ? -1 : versionRef.current
        const response = await fetch(`/api/current-question?version=${version}`, {
          cache: "no-store",
        })

        if (response.status === 204) {
          setConnectionStatus("ready")
          return
        }

        if (!response.ok) throw new Error("Poll failed")

        const next = (await response.json()) as CurrentQuestionResponse
        const nextQuestionId = next.question?.id ?? null
        const questionChanged = questionIdRef.current !== nextQuestionId
        const loaderFilename = next.question?.settings.loaderImage
        const nextLoader =
          questionChanged && loaderFilename && !reduceMotion
            ? loaderByFilename.get(loaderFilename)
            : undefined
        const loaderIsReady = nextLoader
          ? await preloadLoaderImage(nextLoader.src)
          : false

        if (questionChanged) {
          clearKioskResetTimeout()
          setAnswer(null)
          setSubmittedQuestionId(null)
          setMessage(null)
          setShowParticles(false)

          const readyLoader = nextLoader && loaderIsReady ? nextLoader : null
          setActiveLoader(readyLoader)
          if (readyLoader) setLoaderRunId((c) => c + 1)
        }

        versionRef.current = next.version
        questionIdRef.current = nextQuestionId
        setState(next)
        setConnectionStatus("ready")
      } catch {
        setConnectionStatus("error")
      }
    },
    [clearKioskResetTimeout, loaderByFilename, reduceMotion]
  )

  useEffect(() => clearKioskResetTimeout, [clearKioskResetTimeout])

  useEffect(() => {
    const timeout = window.setTimeout(() => void poll(true), 0)
    return () => window.clearTimeout(timeout)
  }, [poll])

  useEffect(() => {
    if (!pollingEnabled) return
    let timeout: number
    let cancelled = false

    const schedule = () => {
      const hidden = document.visibilityState === "hidden"
      const baseDelay = hidden ? 45_000 : kiosk ? 8_000 : pollInterval
      const jitter = Math.round(Math.random() * 3000)
      timeout = window.setTimeout(async () => {
        await poll()
        if (!cancelled) schedule()
      }, baseDelay + jitter)
    }

    schedule()
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [kiosk, poll, pollingEnabled])

  const canSubmit = useMemo(() => {
    if (!question || submitted || submitting) return false
    if (question.type === "multiple_choice") {
      return Array.isArray(answer) && answer.length > 0
    }
    if (question.type === "free_text") {
      return typeof answer === "string" && answer.trim().length > 0
    }
    return answer !== null && answer !== undefined
  }, [answer, question, submitted, submitting])

  function completeKioskReset() {
    const loaderFilename = question?.settings.loaderImage
    const resetLoader =
      loaderFilename && !reduceMotion
        ? loaderByFilename.get(loaderFilename)
        : undefined

    setAnswer(null)
    setSubmittedQuestionId(null)
    setMessage(null)
    setShowParticles(false)
    setActiveLoader(resetLoader ?? null)
    if (resetLoader) setLoaderRunId((c) => c + 1)
    void poll(true)
  }

  async function submit() {
    if (!question || !canSubmit) return

    setSubmitting(true)
    setMessage(null)

    const responseClientId = kiosk
      ? makeClientId(`kiosk_${kioskId ?? "shared"}`)
      : getClientId()

    try {
      const response = await fetch("/api/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: question.id,
          clientId: responseClientId,
          kioskId: kiosk ? (kioskId ?? "kiosk") : null,
          answer,
        }),
      })

      if (response.status === 409) {
        setMessage("A new question is available. Loading it now.")
        await poll(true)
        return
      }

      if (!response.ok) throw new Error("Submit failed")

      const body = (await response.json()) as { duplicate?: boolean }
      setSubmittedQuestionId(question.id)
      setShowParticles(true)
      setMessage(
        body.duplicate
          ? "Your response was already received."
          : "Response received. Thank you!"
      )

      if (kiosk) {
        clearKioskResetTimeout()
        kioskResetTimeoutRef.current = window.setTimeout(() => {
          kioskResetTimeoutRef.current = null
          completeKioskReset()
        }, kioskResetDelayMs)
      }
    } catch {
      setMessage("Something went wrong. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const statusLabel =
    connectionStatus === "checking"
      ? "Checking..."
      : connectionStatus === "error"
        ? pollingEnabled ? "Connection issue — retrying" : "Connection issue"
        : pollingEnabled ? "Live" : "Manual refresh"

  function finishLoader(questionId: number) {
    setActiveLoader((c) => (question?.id === questionId ? null : c))
  }

  const eventName = process.env.NEXT_PUBLIC_EVENT_NAME ?? "Convention Q&A"

  return (
    <main
      className={cn(
        "mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center p-4 sm:p-8",
        kiosk && "max-w-5xl p-8"
      )}
      aria-busy={Boolean(activeLoader)}
    >
      {activeLoader && question ? (
        <QuestionLoader
          key={`${question.id}-${loaderRunId}`}
          loader={activeLoader}
          questionId={question.id}
          onComplete={finishLoader}
        />
      ) : (
        <Card className={cn("marble gap-0 overflow-hidden rounded-2xl border-0 shadow-xl", kiosk && "rounded-3xl")}>
          <CardHeader className={cn("gap-2 p-6", kiosk && "gap-3 p-8")}>
            <CardDescription
              className={cn(
                "font-ui-sans text-sm font-medium uppercase tracking-widest text-[var(--stone-foreground)]/60",
                kiosk && "text-lg"
              )}
            >
              {eventName}
            </CardDescription>

            {viewState === "loading" ? (
              <CardTitle
                className={cn(
                  "text-2xl font-medium text-[var(--stone-foreground)]",
                  kiosk && "text-4xl"
                )}
              >
                Loading...
              </CardTitle>
            ) : question ? (
              <>
                <CardTitle
                  style={{ fontFamily: "var(--font-sans)" }}
                  className={cn(
                    "text-[clamp(1.6rem,4vw,2.4rem)] font-medium leading-snug text-[var(--stone-foreground)]",
                    kiosk && "text-[clamp(2.2rem,5vw,3.4rem)]"
                  )}
                >
                  {question.prompt}
                </CardTitle>
                {question.description && (
                  <CardDescription
                    className={cn(
                      "text-sm text-[var(--stone-foreground)]/65",
                      kiosk && "text-xl"
                    )}
                  >
                    {question.description}
                  </CardDescription>
                )}
              </>
            ) : (
              <CardTitle
                className={cn(
                  "text-2xl font-medium text-[var(--stone-foreground)]",
                  kiosk && "text-4xl"
                )}
              >
                Waiting for the next question
              </CardTitle>
            )}

            <div className="saffron-rule mt-2" />
          </CardHeader>

          <CardContent className={cn("relative grid gap-5 p-6 pt-0", kiosk && "gap-6 p-8 pt-0")}>
            <AnimatePresence mode="wait">
              {viewState === "loading" && (
                <motion.div key="loading" {...(reduceMotion ? {} : fadeVariants)}>
                  <div className="flex flex-col items-center gap-4 py-8">
                    <RefreshCw className={cn("h-8 w-8 animate-spin text-[var(--saffron)]", kiosk && "h-12 w-12")} />
                    <p className={cn("text-[var(--stone-foreground)]/65", kiosk && "text-xl")}>
                      Fetching question...
                    </p>
                  </div>
                </motion.div>
              )}

              {viewState === "error" && (
                <motion.div key="error" {...(reduceMotion ? {} : fadeVariants)}>
                  <div className="flex flex-col items-center gap-4 py-8 text-center">
                    <AlertTriangle className={cn("h-8 w-8 text-destructive", kiosk && "h-12 w-12")} />
                    <p className={cn("text-[var(--stone-foreground)]/80", kiosk && "text-xl")}>
                      Could not connect. We&apos;ll keep trying.
                    </p>
                    <Button
                      variant="outline"
                      className="border-[var(--stone-foreground)]/20 text-[var(--stone-foreground)]"
                      onClick={() => void poll(true)}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Retry now
                    </Button>
                  </div>
                </motion.div>
              )}

              {viewState === "empty" && (
                <motion.div key="empty" {...(reduceMotion ? {} : fadeVariants)}>
                  <div className="flex flex-col items-center gap-4 py-8 text-center">
                    <Inbox className={cn("h-8 w-8 text-[var(--stone-foreground)]/40", kiosk && "h-12 w-12")} />
                    <p className={cn("text-[var(--stone-foreground)]/65", kiosk && "text-xl")}>
                      No question available right now.
                    </p>
                    <p className={cn("text-sm text-[var(--stone-foreground)]/45", kiosk && "text-base")}>
                      {pollingEnabled
                        ? "We'll load the next question automatically."
                        : "Tap refresh when a new question is available."}
                    </p>
                  </div>
                </motion.div>
              )}

              {viewState === "thanks" && (
                <motion.div key="thanks" {...(reduceMotion ? {} : fadeVariants)}>
                  <div className="relative flex flex-col items-center gap-4 py-8">
                    {showParticles && <Particles />}
                    <div className={cn(
                      "thanks-pop flex h-16 w-16 items-center justify-center rounded-full bg-[var(--saffron)]",
                      kiosk && "h-24 w-24"
                    )}>
                      <Check className={cn("h-8 w-8 text-[var(--stone-surface)]", kiosk && "h-12 w-12")} />
                    </div>
                    <p className={cn("text-lg font-semibold text-[var(--stone-foreground)]", kiosk && "text-2xl")}>
                      {message ?? "Response received. Thank you!"}
                    </p>
                    {kiosk && (
                      <p className="text-sm text-[var(--stone-foreground)]/50">
                        Resetting in a few seconds...
                      </p>
                    )}
                    {!kiosk && pollingEnabled && (
                      <p className="text-sm text-[var(--stone-foreground)]/50">
                        We&apos;ll load the next question automatically.
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {viewState === "question" && question && (
                <motion.div key={`q-${question.id}`} {...(reduceMotion ? {} : fadeVariants)}>
                  <div className="grid gap-5">
                    <QuestionRenderer
                      question={question}
                      answer={answer}
                      onAnswer={setAnswer}
                      disabled={submitting || !state?.acceptingResponses}
                      kiosk={kiosk}
                    />

                    <button
                      type="button"
                      disabled={!canSubmit || !state?.acceptingResponses}
                      onClick={submit}
                      className={cn(
                        "sketch sketch-strong mt-1 flex h-14 w-full items-center justify-center rounded-xl text-lg font-bold transition-colors",
                        kiosk && "h-[4.5rem] text-2xl",
                        canSubmit
                          ? "bg-[var(--saffron)] text-[var(--stone-surface)] shadow-lg hover:brightness-110 active:scale-[0.98]"
                          : "bg-[var(--saffron)]/35 text-[var(--stone-foreground)]/40 cursor-not-allowed"
                      )}
                    >
                      {submitting ? "Submitting..." : "Submit"}
                    </button>

                    {message && (
                      <p className="rounded-lg bg-[var(--stone-foreground)]/5 p-3 text-center text-sm text-[var(--stone-foreground)]/65">
                        {message}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>

          <CardFooter className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-[var(--stone-foreground)]/8 px-6 py-3", kiosk && "px-8 py-4")}>
            <span className="flex items-center gap-2 text-xs text-[var(--stone-foreground)]/50">
              <span
                aria-hidden
                className={cn(
                  "h-2 w-2 rounded-full",
                  connectionStatus === "ready" && "bg-green-400",
                  connectionStatus === "checking" && "animate-pulse bg-amber-400",
                  connectionStatus === "loading" && "animate-pulse bg-amber-400",
                  connectionStatus === "error" && "bg-red-400"
                )}
              />
              {statusLabel}
            </span>
            <button
              type="button"
              onClick={() => void poll(true)}
              className="flex items-center gap-1.5 text-xs text-[var(--stone-foreground)]/50 transition-colors hover:text-[var(--stone-foreground)]/80"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </CardFooter>
        </Card>
      )}
    </main>
  )
}
