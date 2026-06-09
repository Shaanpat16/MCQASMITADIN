import { z } from "zod"

import { isLoaderFilename } from "@/lib/loader-assets"

export const questionTypes = [
  "single_choice",
  "multiple_choice",
  "free_text",
  "rating",
  "yes_no",
] as const

export type QuestionType = (typeof questionTypes)[number]

export type QuestionOption = {
  key: string
  label: string
}

export type QuestionSettings = {
  required: boolean
  maxSelections?: number
  characterLimit?: number
  ratingMin?: number
  ratingMax?: number
  loaderImage?: string
}

export type PublicQuestion = {
  id: number
  title: string
  prompt: string
  description: string | null
  type: QuestionType
  options: QuestionOption[]
  settings: QuestionSettings
}

export type QuestionInput = Omit<PublicQuestion, "id">

const optionSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(160),
})

export const questionInputSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    prompt: z.string().trim().min(2).max(500),
    description: z.string().trim().max(1000).nullable().optional(),
    type: z.enum(questionTypes),
    options: z.array(optionSchema).max(20).default([]),
    settings: z
      .object({
        required: z.boolean().default(true),
        maxSelections: z.number().int().min(1).max(20).optional(),
        characterLimit: z.number().int().min(20).max(5000).optional(),
        ratingMin: z.number().int().min(0).max(10).optional(),
        ratingMax: z.number().int().min(1).max(20).optional(),
        loaderImage: z
          .string()
          .trim()
          .refine(
            isLoaderFilename,
            "Loader image must be a supported filename."
          )
          .optional(),
      })
      .default({ required: true }),
  })
  .superRefine((value, context) => {
    const optionKeys = new Set(value.options.map((option) => option.key))

    if (
      ["single_choice", "multiple_choice"].includes(value.type) &&
      value.options.length < 2
    ) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choice questions need at least two options.",
      })
    }

    if (optionKeys.size !== value.options.length) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Option keys must be unique.",
      })
    }

    if (
      value.type === "rating" &&
      (value.settings.ratingMin ?? 1) >= (value.settings.ratingMax ?? 5)
    ) {
      context.addIssue({
        code: "custom",
        path: ["settings", "ratingMax"],
        message: "Maximum rating must be greater than minimum rating.",
      })
    }
  })

export const responseInputSchema = z.object({
  questionId: z.number().int().positive(),
  clientId: z.string().trim().min(8).max(120),
  kioskId: z.string().trim().min(1).max(120).nullable().optional(),
  answer: z.unknown(),
})

export function parseQuestionJson(
  optionsJson: string | null,
  settingsJson: string | null
) {
  return {
    options: optionsJson
      ? (JSON.parse(optionsJson) as QuestionOption[])
      : ([] as QuestionOption[]),
    settings: settingsJson
      ? (JSON.parse(settingsJson) as QuestionSettings)
      : ({ required: true } as QuestionSettings),
  }
}

export function validateAnswer(question: PublicQuestion, answer: unknown) {
  const keys = new Set(question.options.map((option) => option.key))

  switch (question.type) {
    case "single_choice":
      return typeof answer === "string" && keys.has(answer) ? answer : undefined
    case "multiple_choice": {
      if (
        !Array.isArray(answer) ||
        answer.some((item) => typeof item !== "string") ||
        new Set(answer).size !== answer.length ||
        answer.some((item) => !keys.has(item))
      ) {
        return undefined
      }

      const maxSelections =
        question.settings.maxSelections ?? question.options.length
      return answer.length > 0 && answer.length <= maxSelections
        ? answer
        : undefined
    }
    case "free_text": {
      if (typeof answer !== "string") return undefined
      const normalized = answer.trim()
      const maxLength = question.settings.characterLimit ?? 500
      if (
        normalized.length > maxLength ||
        (question.settings.required && normalized.length === 0)
      ) {
        return undefined
      }
      return normalized
    }
    case "rating": {
      const minimum = question.settings.ratingMin ?? 1
      const maximum = question.settings.ratingMax ?? 5
      return typeof answer === "number" &&
        Number.isInteger(answer) &&
        answer >= minimum &&
        answer <= maximum
        ? answer
        : undefined
    }
    case "yes_no":
      return answer === "yes" || answer === "no" ? answer : undefined
  }
}

export function countableOptionKeys(question: PublicQuestion, answer: unknown) {
  if (
    question.type === "single_choice" ||
    question.type === "yes_no" ||
    question.type === "rating"
  ) {
    return [String(answer)]
  }

  if (question.type === "multiple_choice") {
    return answer as string[]
  }

  return []
}
