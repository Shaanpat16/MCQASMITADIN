"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { LoaderAsset } from "@/lib/loader-assets"
import type {
  PublicQuestion,
  QuestionInput,
  QuestionType,
} from "@/lib/questions"

type Props = {
  question?: PublicQuestion
  loaderImages?: LoaderAsset[]
}

const typeLabels: Record<QuestionType, string> = {
  single_choice: "Single choice",
  multiple_choice: "Multiple choice",
  free_text: "Free text",
  rating: "Rating",
  yes_no: "Yes / No",
}

const LETTERS = "ABCDEFGHIJKLMNOPQRST"

function optionLines(question?: PublicQuestion) {
  return question?.options.map((o) => o.label).join("\n") ?? ""
}

export function QuestionForm({ question, loaderImages = [] }: Props) {
  const router = useRouter()
  const [title, setTitle] = useState(question?.title ?? "")
  const [prompt, setPrompt] = useState(question?.prompt ?? "")
  const [description, setDescription] = useState(question?.description ?? "")
  const [type, setType] = useState<QuestionType>(question?.type ?? "single_choice")
  const [optionsText, setOptionsText] = useState(optionLines(question))
  const [required, setRequired] = useState(question?.settings.required ?? true)
  const [maxSelections, setMaxSelections] = useState(question?.settings.maxSelections ?? 2)
  const [characterLimit, setCharacterLimit] = useState(question?.settings.characterLimit ?? 500)
  const [ratingMin, setRatingMin] = useState(question?.settings.ratingMin ?? 1)
  const [ratingMax, setRatingMax] = useState(question?.settings.ratingMax ?? 5)
  const [loaderImage, setLoaderImage] = useState(question?.settings.loaderImage ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const options = useMemo(
    () =>
      optionsText
        .split("\n")
        .map((label) => label.trim())
        .filter(Boolean)
        .map((label, i) => ({ key: `option_${i + 1}`, label })),
    [optionsText]
  )
  const selectedLoader = useMemo(
    () => loaderImages.find((l) => l.filename === loaderImage),
    [loaderImage, loaderImages]
  )

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    const payload: QuestionInput = {
      title,
      prompt,
      description: description || null,
      type,
      options:
        type === "single_choice" || type === "multiple_choice" ? options : [],
      settings: {
        required,
        ...(type === "multiple_choice" ? { maxSelections } : {}),
        ...(type === "free_text" ? { characterLimit } : {}),
        ...(type === "rating" ? { ratingMin, ratingMax } : {}),
        ...(loaderImage ? { loaderImage } : {}),
      },
    }

    const response = await fetch(
      question ? `/api/admin/questions/${question.id}` : "/api/admin/questions",
      {
        method: question ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    )

    setSaving(false)

    if (!response.ok) {
      const body = (await response.json()) as { error?: string }
      setError(body.error ?? "Question could not be saved.")
      return
    }

    router.push("/admin/questions")
    router.refresh()
  }

  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-[1fr_0.75fr]">
      {/* Editor */}
      <Card>
        <CardHeader>
          <CardTitle>{question ? "Edit question" : "Create question"}</CardTitle>
          <CardDescription>Draft the prompt attendees will see.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="title">Internal title</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="prompt">Prompt</Label>
            <Textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Helper text</Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="type">Question type</Label>
            <select
              id="type"
              value={type}
              onChange={(e) => setType(e.target.value as QuestionType)}
              className="h-10 rounded-lg border bg-background px-3 text-sm"
            >
              {Object.entries(typeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="loaderImage">Transition animation</Label>
            {loaderImages.length > 0 ? (
              <>
                <select
                  id="loaderImage"
                  value={loaderImage}
                  onChange={(e) => setLoaderImage(e.target.value)}
                  className="h-10 rounded-lg border bg-background px-3 text-sm"
                >
                  <option value="">No animation</option>
                  {loaderImages.map((l) => (
                    <option key={l.filename} value={l.filename}>{l.label}</option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Shown before this question appears on screen.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Add images to <code>public/loaders</code> to enable transitions.
              </p>
            )}
          </div>
          {(type === "single_choice" || type === "multiple_choice") && (
            <div className="grid gap-2">
              <Label htmlFor="options">Options, one per line</Label>
              <Textarea
                id="options"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                className="min-h-36"
                placeholder={"Option A\nOption B\nOption C"}
              />
            </div>
          )}
          {type === "multiple_choice" && (
            <div className="grid gap-2">
              <Label htmlFor="maxSelections">Maximum selections</Label>
              <Input
                id="maxSelections"
                type="number"
                min={1}
                value={maxSelections}
                onChange={(e) => setMaxSelections(Number(e.target.value))}
              />
            </div>
          )}
          {type === "free_text" && (
            <div className="grid gap-2">
              <Label htmlFor="characterLimit">Character limit</Label>
              <Input
                id="characterLimit"
                type="number"
                min={20}
                max={5000}
                value={characterLimit}
                onChange={(e) => setCharacterLimit(Number(e.target.value))}
              />
            </div>
          )}
          {type === "rating" && (
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="ratingMin">Minimum</Label>
                <Input id="ratingMin" type="number" min={0} value={ratingMin} onChange={(e) => setRatingMin(Number(e.target.value))} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ratingMax">Maximum</Label>
                <Input id="ratingMax" type="number" min={1} max={20} value={ratingMax} onChange={(e) => setRatingMax(Number(e.target.value))} />
              </div>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={required} onCheckedChange={(v) => setRequired(Boolean(v))} />
            Response required
          </label>
          {error && <p className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={saving} className="gap-1.5">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save draft"}
          </Button>
        </CardContent>
      </Card>

      {/* Live preview */}
      <div className="lg:sticky lg:top-20">
        <Card className="marble overflow-hidden rounded-2xl border-0 shadow-lg">
          <CardHeader className="gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[var(--stone-foreground)]/50" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--stone-foreground)]/50">
                Attendee preview
              </span>
            </div>
            <CardTitle className="text-lg text-[var(--stone-foreground)]">
              {prompt || "Your prompt appears here..."}
            </CardTitle>
            {description && (
              <CardDescription className="text-[var(--stone-foreground)]/60">
                {description}
              </CardDescription>
            )}
            <div className="saffron-rule mt-1" />
          </CardHeader>
          <CardContent className="grid gap-3">
            {selectedLoader && (
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--stone-foreground)]/5">
                <Image
                  src={selectedLoader.src}
                  alt={`${selectedLoader.label} loader preview`}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 100vw, 36vw"
                  className="object-contain p-3"
                />
              </div>
            )}
            {(type === "single_choice" || type === "multiple_choice") && options.length > 0 && (
              <div className="grid gap-2">
                {options.map((opt, i) => (
                  <div
                    key={opt.key}
                    className="flex items-center gap-3 rounded-xl bg-[var(--stone-foreground)]/5 p-3"
                  >
                    <span className="option-badge">{LETTERS[i] ?? String(i + 1)}</span>
                    <span className="text-sm text-[var(--stone-foreground)]">{opt.label}</span>
                  </div>
                ))}
              </div>
            )}
            {type === "yes_no" && (
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-center rounded-xl bg-[var(--stone-foreground)]/5 p-3 text-sm text-[var(--stone-foreground)]">
                  Yes
                </div>
                <div className="flex items-center justify-center rounded-xl bg-[var(--stone-foreground)]/5 p-3 text-sm text-[var(--stone-foreground)]">
                  No
                </div>
              </div>
            )}
            {type === "rating" && (
              <div className="flex gap-2">
                {Array.from({ length: Math.min(ratingMax - ratingMin + 1, 10) }, (_, i) => (
                  <div
                    key={i}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--stone-foreground)]/5 text-sm font-semibold text-[var(--stone-foreground)]"
                  >
                    {ratingMin + i}
                  </div>
                ))}
              </div>
            )}
            {type === "free_text" && (
              <div className="rounded-xl border border-[var(--stone-foreground)]/10 bg-[var(--stone-foreground)]/5 p-3 text-sm text-[var(--stone-foreground)]/40">
                Type your response... ({characterLimit} char limit)
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
