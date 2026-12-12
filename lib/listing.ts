/** Helpers shared by the public listing pages (programmes, workshops,
 *  careers, insights, research projects). */

/** Page numbers to show in a pager: first, last, and the current page's
 *  neighbours, with "…" for the gaps. */
export function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: (number | "…")[] = [1]
  if (current > 3) pages.push("…")
  const start = Math.max(2, current - 1)
  const end   = Math.min(total - 1, current + 1)
  for (let i = start; i <= end; i++) pages.push(i)
  if (current < total - 2) pages.push("…")
  pages.push(total)
  return pages
}

/** Add `value` to a multi-select filter, or remove it if already there. */
export function toggleIn<T extends string>(arr: T[], value: T): T[] {
  return arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value]
}
