import "server-only"

const questionPollingValue =
  process.env.QUESTION_POLLING_ENABLED?.trim().toLowerCase()

export const questionPollingEnabled = !["false", "0", "off"].includes(
  questionPollingValue ?? "true",
)
