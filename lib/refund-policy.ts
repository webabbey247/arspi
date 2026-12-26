/** The cancellation refund rules (item 21) as pure functions, so the amount
 *  the learner is shown is exactly the amount owed. Client-safe. */

export type RefundRules = {
  fullRefundBusinessDays: number
  lowProgressDays:        number
  lowProgressMaxPercent:  number
}

export type RefundRule = "free" | "withdrawal" | "business_days" | "low_progress" | "pro_rata"

export type RefundQuote = {
  amount: number
  rule:   RefundRule
  /** Shares of the program not yet done, 0 to 1. */
  unfinishedLessons: number
  unfinishedHours:   number
  /** Percent of lessons completed, 0 to 100. */
  lessonsDonePercent: number
}

export type RefundInput = {
  /** What was paid, less anything already refunded. */
  paid:        number
  purchasedAt: Date
  /** When the cancellation was asked for (or received, for an emailed one). */
  requestedAt: Date
  lessons:     { done: number; total: number }
  minutes:     { done: number; total: number }
  withdrawal:  boolean
  rules:       RefundRules
}

const DAY_MS = 86_400_000

/** The end (23:59:59.999 UTC) of the `n`th business day after `from`,
 *  counting Monday to Friday. The purchase day itself is day 0. */
export function businessDaysDeadline(from: Date, n: number): Date {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()))
  let added = 0
  while (added < n) {
    d.setUTCDate(d.getUTCDate() + 1)
    const wd = d.getUTCDay()
    if (wd !== 0 && wd !== 6) added++
  }
  return new Date(d.getTime() + DAY_MS - 1)
}

const share = (done: number, total: number) => (total > 0 ? Math.min(1, Math.max(0, 1 - done / total)) : 1)
const cents = (n: number) => Math.floor(n * 100 + 1e-6) / 100

export function quoteRefund(i: RefundInput): RefundQuote {
  const unfinishedLessons = share(i.lessons.done, i.lessons.total)
  const unfinishedHours   = share(i.minutes.done, i.minutes.total)
  const lessonsDonePercent = Math.round((1 - unfinishedLessons) * 100)
  const base = { unfinishedLessons, unfinishedHours, lessonsDonePercent }
  const paid = Math.max(0, i.paid)

  if (paid === 0) return { ...base, amount: 0, rule: "free" }
  if (i.withdrawal) return { ...base, amount: paid, rule: "withdrawal" }
  if (i.requestedAt <= businessDaysDeadline(i.purchasedAt, i.rules.fullRefundBusinessDays)) {
    return { ...base, amount: paid, rule: "business_days" }
  }
  const lowProgressEnd = new Date(i.purchasedAt.getTime() + i.rules.lowProgressDays * DAY_MS)
  if (i.requestedAt <= lowProgressEnd && lessonsDonePercent <= i.rules.lowProgressMaxPercent) {
    return { ...base, amount: paid, rule: "low_progress" }
  }
  // The unfinished share, by lessons and by hours, whichever is higher.
  return { ...base, amount: cents(paid * Math.max(unfinishedLessons, unfinishedHours)), rule: "pro_rata" }
}

/** One sentence on why the amount is what it is, for the learner and admins. */
export function explainRefund(q: RefundQuote, rules: RefundRules): string {
  switch (q.rule) {
    case "free":          return "This program was free, so there is nothing to refund."
    case "withdrawal":    return "You are within your 14-day right to withdraw, so you get a full refund."
    case "business_days": return `You are cancelling within ${rules.fullRefundBusinessDays} business days of enrolling, so you get a full refund.`
    case "low_progress":  return `You are cancelling within ${rules.lowProgressDays} days of enrolling and have completed ${q.lessonsDonePercent}% of the lessons (no more than ${rules.lowProgressMaxPercent}%), so you get a full refund.`
    case "pro_rata": {
      if (q.amount === 0) return "You have completed the whole program, so there is nothing to refund."
      const pct = (n: number) => `${Math.round(n * 100)}%`
      return `You get back the unfinished part of the program: ${pct(q.unfinishedLessons)} of the lessons and ${pct(q.unfinishedHours)} of the hours are unfinished, and the higher share is used.`
    }
  }
}
