/** A project's story: three rich-text sections, in the order they are shown,
 *  each with an optional plain-text excerpt for the Consulting page cards.
 *  Used by the admin form, the project page and the Consulting case studies.
 *  Client-safe. */
export const PROJECT_STORY = [
  { key: "challenge", excerpt: "challengeExcerpt", label: "The challenge" },
  { key: "approach",  excerpt: "approachExcerpt",  label: "What we did" },
  { key: "outcome",   excerpt: "outcomeExcerpt",   label: "Outcome" },
] as const

export type ProjectStoryKey     = (typeof PROJECT_STORY)[number]["key"]
export type ProjectExcerptKey   = (typeof PROJECT_STORY)[number]["excerpt"]
export type ProjectStory        = Record<ProjectStoryKey, string>
/** Empty excerpt (null) = the card falls back to the trimmed full section. */
export type ProjectExcerpts     = Record<ProjectExcerptKey, string | null>

/** Longest excerpt, so Consulting cards stay about the same height. */
export const STORY_EXCERPT_MAX = 140

/** "Oct 2025 – Apr 2026", "Started Nov 2025", or null without dates. */
export function fmtProjectPeriod(start: string | Date | null, end: string | Date | null): string | null {
  const fmt = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" })
  if (start && end) return `${fmt(start)} – ${fmt(end)}`
  if (start)        return `Started ${fmt(start)}`
  return end ? `Through ${fmt(end)}` : null
}
