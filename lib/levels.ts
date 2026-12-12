// Display labels and badge colours for programme and workshop levels.
// Keyed by string so values read straight from the API need no cast;
// callers fall back to the raw value for an unknown level.

export type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED"

export const LEVEL_LABELS: Record<string, string> = {
  BEGINNER:     "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED:     "Advanced",
}

export const LEVEL_COLORS: Record<string, string> = {
  BEGINNER:     "bg-emerald-50 text-emerald-700",
  INTERMEDIATE: "bg-amber-50 text-amber-700",
  ADVANCED:     "bg-rose-50 text-rose-700",
}

/** Workshops add an all-levels option, shown as "General". */
export const WORKSHOP_LEVEL_LABELS: Record<string, string> = { ALL: "General", ...LEVEL_LABELS }
