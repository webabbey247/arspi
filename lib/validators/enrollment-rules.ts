import { z } from "zod"

const days = (max: number) => z.number().int().min(0).max(max)

/** The editable refund, withdrawal and inactivity rules. */
export const enrollmentRulesSchema = z.object({
  fullRefundBusinessDays: days(30),
  lowProgressDays:        days(90),
  lowProgressMaxPercent:  z.number().int().min(0).max(100),
  refundDueDays:          days(60),
  withdrawalDays:         days(60),
  blockEuUkPaid:          z.boolean(),
  inactivityMonths:       z.number().int().min(1).max(24),
})
export type EnrollmentRulesInput = z.infer<typeof enrollmentRulesSchema>
