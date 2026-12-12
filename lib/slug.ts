/** URL slug from a title: "Policy & Practice 2026" → "policy-practice-2026".
 *  Pure, so forms (live preview) and services (on save) agree. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
