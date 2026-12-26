import "server-only"
import type { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { CONSENT_WORDING, type ConsentKind, type SignupConsent } from "@/lib/consent"
import { termsPrivacyVersion } from "@/services/policy.service"

type Tx = Prisma.TransactionClient

/** The sign-up answers as consent rows (terms and age must already be true). */
export async function signupConsentRows(userId: string, c: SignupConsent): Promise<Prisma.ConsentCreateManyInput[]> {
  const version = await termsPrivacyVersion()
  return [
    { userId, kind: "terms_privacy", accepted: c.acceptTerms, wording: CONSENT_WORDING.terms_privacy, version },
    { userId, kind: "age_18",        accepted: c.confirmAge,  wording: CONSENT_WORDING.age_18 },
    { userId, kind: "marketing",     accepted: c.marketing,   wording: CONSENT_WORDING.marketing },
  ]
}

/** Records the sign-up answers and sets the marketing preference to match. */
export async function recordSignupConsent(userId: string, c: SignupConsent, tx: Tx = db): Promise<void> {
  await tx.consent.createMany({ data: await signupConsentRows(userId, c) })
  await tx.profile.upsert({
    where:  { userId },
    create: { userId, emailOptIn: c.marketing },
    update: { emailOptIn: c.marketing },
  })
}

/** A later change to the marketing preference (account settings). */
export async function recordMarketingChoice(userId: string, accepted: boolean): Promise<void> {
  await db.consent.create({ data: { userId, kind: "marketing", accepted, wording: CONSENT_WORDING.marketing } })
}

/** The entry-requirements confirmation given when enrolling, with the
 *  requirements exactly as they were shown. */
export async function recordEntryConfirmation(
  userId: string, program: { id: string; entryRequirements: string }, evidence: string | null,
): Promise<void> {
  await db.consent.create({
    data: {
      userId, kind: "entry_requirements", accepted: true, courseId: program.id, evidence,
      wording: `${CONSENT_WORDING.entry_requirements}\nEntry requirements shown: ${program.entryRequirements}`,
    },
  })
}

/** True once the person has agreed to the terms and confirmed their age. */
export async function hasSignupConsent(userId: string): Promise<boolean> {
  const kinds = await db.consent.findMany({
    where:  { userId, accepted: true, kind: { in: ["terms_privacy", "age_18"] } },
    select: { kind: true }, distinct: ["kind"],
  })
  return kinds.length === 2
}

export type ConsentRecord = {
  id: string; kind: ConsentKind; accepted: boolean; wording: string; version: string | null
  courseTitle: string | null; evidence: string | null; createdAt: string
}

/** Everything one person answered, newest first: the administrator's view. */
export async function getConsentRecords(userId: string): Promise<ConsentRecord[]> {
  const rows = await db.consent.findMany({ where: { userId }, orderBy: { createdAt: "desc" } })
  const courseIds = [...new Set(rows.map(r => r.courseId).filter((id): id is string => !!id))]
  const courses = courseIds.length
    ? await db.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, title: true } })
    : []
  return rows.map(r => ({
    id: r.id, kind: r.kind as ConsentKind, accepted: r.accepted, wording: r.wording, version: r.version,
    courseTitle: courses.find(c => c.id === r.courseId)?.title ?? null, evidence: r.evidence,
    createdAt: r.createdAt.toISOString(),
  }))
}
