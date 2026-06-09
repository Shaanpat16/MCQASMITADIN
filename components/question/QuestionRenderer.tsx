"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import type { PublicQuestion } from "@/lib/questions"

type Props = {
  question: PublicQuestion
  answer: unknown
  onAnswer: (answer: unknown) => void
  disabled?: boolean
  kiosk?: boolean
}

const LETTERS = "ABCDEFGHIJKLMNOPQRST"

function OptionBadge({
  letter,
  selected,
  kiosk,
}: {
  letter: string
  selected: boolean
  kiosk?: boolean
}) {
  return (
    <span
      className={cn("option-badge", selected && "selected", kiosk && "kiosk-option-badge")}
      aria-hidden
    >
      {letter}
    </span>
  )
}

export function QuestionRenderer({
  question,
  answer,
  onAnswer,
  disabled,
  kiosk,
}: Props) {
  if (question.type === "free_text") {
    const charLimit = question.settings.characterLimit ?? 500
    const currentLength = typeof answer === "string" ? answer.length : 0

    return (
      <div className="grid gap-2">
        <Textarea
          value={typeof answer === "string" ? answer : ""}
          onChange={(event) => onAnswer(event.target.value)}
          disabled={disabled}
          maxLength={charLimit}
          placeholder="Type your response..."
          className={cn(
            "sketch sketch-thin min-h-36 rounded-xl border-none bg-card text-base",
            kiosk && "min-h-52 text-xl"
          )}
        />
        <span
          className={cn(
            "text-right text-sm text-muted-foreground",
            kiosk && "text-base"
          )}
        >
          {currentLength} / {charLimit}
        </span>
      </div>
    )
  }

  if (question.type === "rating") {
    const min = question.settings.ratingMin ?? 1
    const max = question.settings.ratingMax ?? 5
    const values = Array.from({ length: max - min + 1 }, (_, i) => min + i)
    const cols = values.length <= 5 ? values.length : 5

    return (
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
      >
        {values.map((value, i) => {
          const selected = answer === value
          return (
            <button
              key={value}
              type="button"
              disabled={disabled}
              className={cn(
                "option-animate sketch sketch-strong flex items-center justify-center rounded-xl bg-card text-lg font-semibold transition-colors",
                kiosk ? "h-[5.5rem] text-2xl" : "h-16",
                selected
                  ? "bg-[var(--saffron)] text-[var(--stone-surface)] shadow-lg"
                  : "hover:bg-accent"
              )}
              style={{ animationDelay: `${i * 50}ms` }}
              onClick={() => onAnswer(value)}
            >
              {value}
            </button>
          )
        })}
      </div>
    )
  }

  const options =
    question.type === "yes_no"
      ? [
          { key: "yes", label: "Yes" },
          { key: "no", label: "No" },
        ]
      : question.options

  if (question.type === "multiple_choice") {
    const selected = Array.isArray(answer) ? (answer as string[]) : []
    const maxSelections = question.settings.maxSelections ?? options.length

    return (
      <div className="grid gap-3">
        <p
          className={cn(
            "text-sm text-muted-foreground",
            kiosk && "text-base"
          )}
        >
          Select up to {maxSelections} — {selected.length} chosen
        </p>
        {options.map((option, i) => {
          const checked = selected.includes(option.key)
          const wouldExceed = !checked && selected.length >= maxSelections

          return (
            <button
              key={option.key}
              type="button"
              disabled={disabled || wouldExceed}
              className={cn(
                "option-animate sketch sketch-strong flex items-center gap-3 rounded-xl bg-card p-4 text-left transition-colors",
                kiosk ? "min-h-[5rem] gap-4 p-5 text-xl" : "min-h-[3.5rem] text-base",
                checked
                  ? "bg-[var(--saffron-muted)] shadow-[inset_0_0_0_2px_var(--saffron)]"
                  : "hover:bg-accent disabled:opacity-40"
              )}
              style={{ animationDelay: `${i * 60}ms` }}
              onClick={() =>
                onAnswer(
                  checked
                    ? selected.filter((key) => key !== option.key)
                    : [...selected, option.key]
                )
              }
            >
              <Checkbox checked={checked} aria-hidden className="pointer-events-none" />
              <OptionBadge
                letter={LETTERS[i] ?? String(i + 1)}
                selected={checked}
                kiosk={kiosk}
              />
              <span className="flex-1">{option.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {options.map((option, i) => {
        const selected = answer === option.key

        return (
          <button
            key={option.key}
            type="button"
            disabled={disabled}
            className={cn(
              "option-animate sketch sketch-strong flex items-center gap-3 rounded-xl bg-card p-4 text-left transition-colors",
              kiosk ? "min-h-[5rem] gap-4 p-5 text-xl" : "min-h-[3.5rem] text-base",
              selected
                ? "bg-[var(--saffron-muted)] shadow-[inset_0_0_0_2px_var(--saffron)]"
                : "hover:bg-accent disabled:opacity-40"
            )}
            style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => onAnswer(option.key)}
          >
            <OptionBadge
              letter={LETTERS[i] ?? String(i + 1)}
              selected={selected}
              kiosk={kiosk}
            />
            <span className="flex-1">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
