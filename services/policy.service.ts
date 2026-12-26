import "server-only"
import { db } from "@/lib/db"
import { POLICY_PAGES, type PolicySlug } from "@/lib/policies"
import { sanitizeRich } from "@/lib/sanitize"

export type PolicyRow = { slug: PolicySlug; title: string; body: string; version: number; updatedAt: Date | null }

/** Every policy, in POLICY_PAGES order; one not saved yet comes back empty. */
export async function getPolicies(): Promise<PolicyRow[]> {
  const rows = await db.policy.findMany()
  return POLICY_PAGES.map(p => {
    const row = rows.find(r => r.slug === p.slug)
    return { slug: p.slug, title: p.title, body: row?.body ?? "", version: row?.version ?? 0, updatedAt: row?.updatedAt ?? null }
  })
}

export async function getPolicy(slug: PolicySlug): Promise<PolicyRow> {
  return (await getPolicies()).find(p => p.slug === slug)!
}

/** Saves the text. The version goes up only when the text actually changes,
 *  so re-saving doesn't make earlier consents look out of date. */
export async function updatePolicy(slug: PolicySlug, body: string): Promise<PolicyRow> {
  const clean   = sanitizeRich(body) ?? ""
  const title   = POLICY_PAGES.find(p => p.slug === slug)!.title
  const current = await db.policy.findUnique({ where: { slug } })
  if (current && current.body === clean) return { ...current, slug }
  const row = await db.policy.upsert({
    where:  { slug },
    create: { slug, title, body: clean, version: 1 },
    update: { body: clean, version: { increment: 1 } },
  })
  return { ...row, slug }
}

/** "terms v2, privacy v1": the versions a sign-up consent refers to. */
export async function termsPrivacyVersion(): Promise<string> {
  const rows = await db.policy.findMany({ where: { slug: { in: ["terms", "privacy"] } }, select: { slug: true, version: true } })
  const v = (slug: string) => rows.find(r => r.slug === slug)?.version ?? 0
  return `terms v${v("terms")}, privacy v${v("privacy")}`
}
