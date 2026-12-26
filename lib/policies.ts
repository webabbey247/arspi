/** The site's policy pages, served at /policies/<slug>. Client-safe. */
export const POLICY_PAGES = [
  { slug: "terms",   title: "Terms and Conditions" },
  { slug: "privacy", title: "Privacy Policy" },
  { slug: "refund",  title: "Refund Policy" },
  { slug: "cookies", title: "Cookie Policy" },
] as const

export type PolicySlug = (typeof POLICY_PAGES)[number]["slug"]

export const policyHref = (slug: PolicySlug) => `/policies/${slug}`

export const isPolicySlug = (v: string): v is PolicySlug => POLICY_PAGES.some(p => p.slug === v)
