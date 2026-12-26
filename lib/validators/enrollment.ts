import { z } from "zod"

/** Longest note a learner can give on how they meet the entry requirements. */
export const EVIDENCE_MAX = 2000

/** The enrollment request: the entry-requirements box must be ticked. */
export const enrollmentRequestSchema = z.object({
  confirmEntry: z.literal(true, { message: "Please confirm that you meet the entry requirements." }),
  evidence:     z.string().trim().max(EVIDENCE_MAX).optional(),
})
export type EnrollmentRequest = z.infer<typeof enrollmentRequestSchema>
