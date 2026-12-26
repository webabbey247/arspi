import "server-only"
import { db } from "@/lib/db"
import { paidEnrollmentBlocked } from "@/lib/blocked-countries"
import type { EnrollmentRulesInput } from "@/lib/validators/enrollment-rules"

/** The one row of refund, withdrawal and inactivity rules. */
export type EnrollmentRules = EnrollmentRulesInput

const ID = "default"
const pick = (row: { id: string; updatedAt: Date } & EnrollmentRules): EnrollmentRules => ({
  fullRefundBusinessDays: row.fullRefundBusinessDays, lowProgressDays: row.lowProgressDays,
  lowProgressMaxPercent: row.lowProgressMaxPercent, refundDueDays: row.refundDueDays,
  withdrawalDays: row.withdrawalDays, blockEuUkPaid: row.blockEuUkPaid, inactivityMonths: row.inactivityMonths,
})

export async function getEnrollmentRules(): Promise<EnrollmentRules> {
  // Created with the column defaults the first time it's read.
  return pick(await db.enrollmentRules.upsert({ where: { id: ID }, create: { id: ID }, update: {} }))
}

export async function updateEnrollmentRules(input: EnrollmentRulesInput): Promise<EnrollmentRules> {
  return pick(await db.enrollmentRules.upsert({ where: { id: ID }, create: { id: ID, ...input }, update: input }))
}

/** True when a paid enrollment from this country must be refused now. */
export async function paidCountryBlocked(country: string | null | undefined): Promise<boolean> {
  if (!paidEnrollmentBlocked(country)) return false
  return (await getEnrollmentRules()).blockEuUkPaid
}
