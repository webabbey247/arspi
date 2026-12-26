/**
 * The live number of published programs, for marketing copy ("56"). Null when
 * the count is unknown, so callers leave the number out rather than guess.
 */
export function programCountLabel(count: number | null | undefined): string | null {
  return count && count > 0 ? String(count) : null
}
