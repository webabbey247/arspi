/** The small line under the title on a certificate, e.g.
 *  "8 weeks · 80 learning hours" or "Workshop · Held online · 2 hours".
 *  Pure, so the PDF, the verify page and the issuing code agree. */
import { parseDuration, fmtWeeks } from "@/lib/program-duration"
import { curriculumMinutes, hoursFromMinutes } from "@/lib/lesson-duration"
import { computeDurationHours, WORKSHOP_CATEGORY_LABEL } from "@/lib/workshop-helpers"

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
const join = (parts: (string | number | null | false | undefined)[]) => parts.filter(Boolean).join(" · ")

/** Weeks from the programme's duration; hours from its lesson estimates.
 *  Either part is left out when unknown. */
export function programmeDetailLine(duration: string | null, curriculum: unknown): string {
  const hours = hoursFromMinutes(curriculumMinutes(curriculum))
  return join([
    fmtWeeks(Number(parseDuration(duration).weeks) || null),
    hours && plural(hours, "learning hour"),
  ])
}

export function workshopDetailLine(w: {
  category:  string
  medium:    string
  venueCity: string | null
  startTime: string
  endTime:   string
}): string {
  const hours = computeDurationHours(w.startTime, w.endTime)
  const where = w.medium === "ONLINE" ? "Held online" : w.venueCity ? `Held in ${w.venueCity}` : null
  return join([
    WORKSHOP_CATEGORY_LABEL[w.category] ?? "Workshop",
    where,
    hours && plural(hours, "hour"),
  ])
}
