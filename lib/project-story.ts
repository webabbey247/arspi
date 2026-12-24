/** A project's story: three rich-text sections, in the order they are shown.
 *  Used by the admin form, the project page and the Consulting case studies.
 *  Client-safe. */
export const PROJECT_STORY = [
  { key: "challenge", label: "The challenge" },
  { key: "approach",  label: "What we did" },
  { key: "outcome",   label: "Outcome" },
] as const

export type ProjectStoryKey = (typeof PROJECT_STORY)[number]["key"]
export type ProjectStory    = Record<ProjectStoryKey, string>

/** "Oct 2025 – Apr 2026", "Started Nov 2025", or null without dates. */
export function fmtProjectPeriod(start: string | Date | null, end: string | Date | null): string | null {
  const fmt = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" })
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  if (start)        return `Started ${fmt(start)}`
  return end ? `Through ${fmt(end)}` : null
}
