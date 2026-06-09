"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Archive, Rocket, StopCircle } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

export function DeployButton({
  questionId,
  title,
}: {
  questionId: number
  title: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function deploy() {
    setLoading(true)

    try {
      const response = await fetch("/api/admin/deploy-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      })
      const result = (await response.json().catch(() => null)) as {
        error?: string
      } | null

      if (!response.ok) {
        throw new Error(result?.error ?? "Question could not be deployed.")
      }

      setOpen(false)
      toast.success(`"${title}" is now live`, {
        description: "Attendee screens will update within about 10 seconds.",
      })
      router.refresh()
    } catch (error) {
      toast.error("Question was not deployed", {
        description:
          error instanceof Error
            ? error.message
            : "Please try again in a moment.",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button size="sm" disabled={loading} />}>
        <Rocket className="mr-1 h-3.5 w-3.5" />
        {loading ? "Deploying..." : "Deploy"}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Deploy &ldquo;{title}&rdquo;?</AlertDialogTitle>
          <AlertDialogDescription>
            This replaces the current question for every attendee. Clients should
            refresh within about 10 seconds.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={loading} onClick={deploy}>
            {loading ? "Deploying..." : "Deploy question"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function EndQuestionButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function endQuestion() {
    setLoading(true)
    const response = await fetch("/api/admin/end-question", { method: "POST" })
    setLoading(false)
    if (response.ok) {
      toast.success("Question ended", {
        description: "Attendee screens will clear shortly.",
      })
      router.refresh()
    }
  }

  return (
    <Button variant="destructive" disabled={loading} onClick={endQuestion} className="gap-1.5">
      <StopCircle className="h-4 w-4" />
      {loading ? "Ending..." : "End question"}
    </Button>
  )
}

export function ArchiveButton({ questionId }: { questionId: number }) {
  const router = useRouter()

  async function archive() {
    const response = await fetch(`/api/admin/questions/${questionId}`, {
      method: "DELETE",
    })
    if (response.ok) {
      toast.success("Question archived")
      router.refresh()
    }
  }

  return (
    <Button size="sm" variant="ghost" onClick={archive} className="gap-1 text-muted-foreground">
      <Archive className="h-3.5 w-3.5" />
      Archive
    </Button>
  )
}
