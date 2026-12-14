/** Certificate numbers and verification links — pure helpers, safe anywhere. */

/** ARPS-2026-00042. People type it with spaces, lower case or no dashes. */
const NUMBER_RE = /^ARPS-?(\d{4})-?(\d{5,})$/

/** The long code in links on certificates issued before numbers existed. */
const LEGACY_CODE_RE = /^[a-z0-9]{20,32}$/

export type CertificateRef =
  | { kind: "number"; value: string }
  | { kind: "code";   value: string }

/** Reads what someone typed or followed a link with. Null when it can't be a
 *  certificate reference at all. */
export function parseCertificateRef(input: string): CertificateRef | null {
  const compact = input.replace(/\s+/g, "")
  const n = compact.toUpperCase().match(NUMBER_RE)
  if (n) return { kind: "number", value: `ARPS-${n[1]}-${n[2]}` }
  const code = compact.toLowerCase()
  return LEGACY_CODE_RE.test(code) ? { kind: "code", value: code } : null
}

/** The public verification page; old /verify links redirect here (next.config.ts). */
export const VERIFY_HOME = "/certificates/verify"
/** A certificate's verification page, by number or legacy code. */
export const verifyPath = (ref: string) => `${VERIFY_HOME}/${ref}`
/** The certificate PDF, by number or legacy code. Public, like the verify page. */
export const certificateDownloadPath = (ref: string) => `/api/certificates/verify/${ref}/download`

/** "7 December 2026". Fixed to UTC so the PDF, the verify page and the share
 *  card show the same date wherever the server runs. */
export const fmtCertificateDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

/** Public lookups per visitor. Enough for an employer checking a pile of
 *  CVs; too few to walk through every number. */
export const VERIFY_RATE_LIMIT = { name: "certificate-verify", limit: 20, windowMs: 60_000 }
