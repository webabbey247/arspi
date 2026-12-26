/** Paid enrollments are not accepted from the EU or the UK until the online
 *  withdrawal button (14-day cooling-off right) exists. Client-safe. */

/** The 27 EU member states and the UK, as ISO 3166-1 alpha-2 codes. */
const EU_UK = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "GB",
])

/** The visitor's country as the host (Vercel) reports it from their IP;
 *  null locally and when unknown. */
export function visitorCountry(h: Headers): string | null {
  return h.get("x-vercel-ip-country")
}

export function paidEnrollmentBlocked(country: string | null | undefined): boolean {
  return !!country && EU_UK.has(country.toUpperCase())
}

export const BLOCKED_COUNTRY_MESSAGE =
  "We can't accept paid enrollments from the EU or the UK yet. Please contact us and we'll let you know when we can."
