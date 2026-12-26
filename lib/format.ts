/** Display formatters shared by the dashboards. Pure and locale-fixed
 *  (en-GB) so a date reads the same on every screen. */

/** "12 Dec 2026". Empty or unparsable input shows `fallback`. */
export function fmtDate(value: string | Date | null | undefined, fallback = "–"): string {
  if (!value) return fallback
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return fallback
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
}

/** "USD $1,200": every amount on the site is in US dollars, and says so. */
export function fmtUsd(amount: number): string {
  return `USD $${amount.toLocaleString("en-US")}`
}

/** "USD $1,200", or "Free" for zero or a free pricing model. */
export function fmtPrice(amount: number, pricing?: string): string {
  return pricing === "free" || amount === 0 ? "Free" : fmtUsd(amount)
}
