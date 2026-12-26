import { z } from "zod"

/** Why an administrator may decline an enrollment (item 20). Client-safe. */
export const DECLINE_REASONS = [
  "Entry requirements not met",
  "False or misleading information",
  "Duplicate enrollment",
  "Other",
] as const

export const declineFields = z.object({
  reason: z.enum(DECLINE_REASONS, { message: "Choose a reason." }),
  note:   z.string().trim().max(1000).optional(),
})
export type DeclineInput = z.infer<typeof declineFields>

/** "Other" needs a note: the learner is told the reason. */
export const declineNeedsNote = (d: DeclineInput) => d.reason !== "Other" || !!d.note
export const DECLINE_NOTE_REQUIRED = "Explain the reason."

/** A cancellation an administrator enters for a learner who asked by email. */
export const emailCancellationSchema = z.object({
  /** The day the email was received (YYYY-MM-DD); refunds are worked out from it. */
  receivedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date the email was received."),
})
