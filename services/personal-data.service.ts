import "server-only"
import { createHash } from "node:crypto"
import type { Prisma } from "@prisma/client"
import { UTApi } from "uploadthing/server"
import { db } from "@/lib/db"
import { personName } from "@/lib/person"
import type { PersonalDataCorrection, PersonalDataSummary } from "@/lib/personal-data"

/** Item 24: find, export, correct and delete everything held about one
 *  person, by email. Records that must be kept (grades, certificates,
 *  payments, refunds, consent records, paid workshop seats) stay, tied to an
 *  anonymized account; everything else is removed. Each action is logged
 *  in data_requests with a hash of the email, never the address itself. */

type Result<T> = ({ ok: true } & T) | { ok: false; status: number; error: string }
const fail = (status: number, error: string) => ({ ok: false as const, status, error })

const normal = (email: string) => email.trim().toLowerCase()
const emailHash = (email: string) => createHash("sha256").update(normal(email)).digest("hex")
const byEmail = (email: string) => ({ email: { equals: normal(email), mode: "insensitive" as const } })

async function logRequest(kind: "export" | "correct" | "erase", email: string, adminId: string, userId: string | null, summary: object) {
  await db.dataRequest.create({ data: { kind, emailHash: emailHash(email), userId, adminId, summary: summary as Prisma.InputJsonValue } })
}

/** Every record that names this email, loaded once for all three actions. */
async function gather(email: string) {
  const where = byEmail(email)
  const [user, enquiries, consultations, subscriber, workshops, applications] = await Promise.all([
    db.user.findFirst({
      where,
      include: {
        profile: true, enrollments: { include: { course: { select: { title: true } } } },
        certificates: true, consents: true,
      },
    }),
    db.contactMessage.findMany({ where }),
    db.consultationRequest.findMany({ where }),
    db.newsletterSubscriber.findFirst({ where }),
    db.workshopRegistration.findMany({ where, include: { certificate: true } }),
    db.careerApplication.findMany({ where, include: { career: { select: { title: true } } } }),
  ])
  return { user, enquiries, consultations, subscriber, workshops, applications }
}

/** A paid or certified workshop seat is a record that must be kept. */
const keptSeat = (w: { fee: number; status: string; certificate: unknown }) => (w.fee > 0 && w.status === "CONFIRMED") || !!w.certificate

// ── Find ──────────────────────────────────────────────────────────────────────

export async function findPersonalData(email: string): Promise<PersonalDataSummary> {
  const g = await gather(email)
  const u = g.user
  const [payments, grades, submissions] = u ? await Promise.all([
    db.payment.count({ where: { userId: u.id } }),
    db.courseGrade.count({ where: { userId: u.id } }),
    db.assignmentSubmission.count({ where: { userId: u.id } }),
  ]) : [0, 0, 0]
  return {
    email: normal(email),
    account: u ? {
      id: u.id, role: u.role, status: u.status, createdAt: u.createdAt.toISOString(),
      name: personName(u), phone: u.profile?.phone ?? null,
      firstName: u.profile?.firstName ?? null, lastName: u.profile?.lastName ?? null,
      erased: u.email.endsWith("@erased.invalid"),
      counts: {
        enrollments: u.enrollments.length, certificates: u.certificates.length, consents: u.consents.length,
        payments, grades, submissions,
      },
    } : null,
    enquiries:     g.enquiries.map(e => ({ id: e.id, name: `${e.firstName} ${e.lastName}`, date: e.createdAt.toISOString(), subject: e.subject })),
    consultations: g.consultations.map(c => ({ id: c.id, name: c.fullName, date: c.createdAt.toISOString(), subject: c.serviceArea })),
    subscriber:    g.subscriber ? { status: g.subscriber.status, date: g.subscriber.subscribedAt.toISOString() } : null,
    workshops:     g.workshops.map(w => ({ id: w.id, name: `${w.firstName} ${w.lastName}`, date: w.createdAt.toISOString(), subject: w.workshopTitle, kept: keptSeat(w) })),
    applications:  g.applications.map(a => ({ id: a.id, name: a.fullName, date: a.createdAt.toISOString(), subject: a.career.title })),
  }
}

// ── Export ────────────────────────────────────────────────────────────────────

/** Everything held, as one JSON document. Password hashes and tokens are
 *  security data, not the person's data, so they are left out. */
export async function exportPersonalData(email: string, adminId: string) {
  const g = await gather(email)
  const u = g.user
  const account = u ? await (async () => {
    const [payments, refunds, grades, submissions, attempts, progress, plans] = await Promise.all([
      db.payment.findMany({ where: { userId: u.id } }),
      db.refund.findMany({ where: { userId: u.id } }),
      db.courseGrade.findMany({ where: { userId: u.id } }),
      db.assignmentSubmission.findMany({ where: { userId: u.id }, omit: { markingDraft: true } }),
      db.assessmentAttempt.findMany({ where: { userId: u.id }, omit: { markingDraft: true, optionMap: true } }),
      db.lessonProgress.findMany({ where: { userId: u.id } }),
      db.studyPlan.findMany({ where: { userId: u.id } }),
    ])
    return {
      id: u.id, email: u.email, role: u.role, status: u.status, createdAt: u.createdAt, emailVerified: u.emailVerified,
      profile: u.profile, enrollments: u.enrollments, certificates: u.certificates, consents: u.consents,
      payments, refunds, grades, submissions, assessmentAttempts: attempts, lessonProgress: progress, studyPlans: plans,
    }
  })() : null
  const data = {
    exportedAt: new Date().toISOString(),
    email: normal(email),
    account,
    enquiries: g.enquiries, consultations: g.consultations, newsletter: g.subscriber,
    workshopRegistrations: g.workshops, careerApplications: g.applications,
  }
  await logRequest("export", email, adminId, u?.id ?? null, {
    account: !!u, enquiries: g.enquiries.length, consultations: g.consultations.length,
    workshops: g.workshops.length, applications: g.applications.length, newsletter: !!g.subscriber,
  })
  return data
}

// ── Correct ───────────────────────────────────────────────────────────────────

/** Fixes a name, phone or email on every record that holds it. */
export async function correctPersonalData(email: string, c: PersonalDataCorrection, adminId: string): Promise<Result<{ email: string }>> {
  const g = await gather(email)
  if (!g.user && !g.enquiries.length && !g.consultations.length && !g.subscriber && !g.workshops.length && !g.applications.length) {
    return fail(404, "Nothing is held for this email.")
  }
  const newEmail = c.newEmail ? normal(c.newEmail) : null
  if (newEmail && newEmail !== normal(email)) {
    const taken = await db.user.findFirst({ where: byEmail(newEmail), select: { id: true } })
    if (taken && taken.id !== g.user?.id) return fail(409, "Another account already uses that email.")
  }
  const full = [c.firstName, c.lastName].filter(Boolean).join(" ")
  const nameParts = c.firstName !== undefined || c.lastName !== undefined
  const changed: string[] = []
  const where = byEmail(email)

  await db.$transaction(async tx => {
    if (g.user) {
      const profile = {
        ...(c.firstName !== undefined && { firstName: c.firstName }),
        ...(c.lastName  !== undefined && { lastName:  c.lastName }),
        ...(c.phone     !== undefined && { phone:     c.phone || null }),
      }
      if (Object.keys(profile).length) {
        await tx.profile.upsert({ where: { userId: g.user.id }, create: { userId: g.user.id, ...profile }, update: profile })
      }
      if (newEmail) await tx.user.update({ where: { id: g.user.id }, data: { email: newEmail } })
    }
    const nameFirstLast = {
      ...(c.firstName !== undefined && { firstName: c.firstName }),
      ...(c.lastName  !== undefined && { lastName:  c.lastName }),
    }
    await tx.contactMessage.updateMany({ where, data: { ...nameFirstLast, ...(c.phone !== undefined && { phone: c.phone || null }), ...(newEmail && { email: newEmail }) } })
    await tx.workshopRegistration.updateMany({ where, data: { ...nameFirstLast, ...(newEmail && { email: newEmail }) } })
    await tx.workshopCertificate.updateMany({ where, data: { ...(nameParts && full && { recipientName: full }), ...(newEmail && { email: newEmail }) } })
    await tx.consultationRequest.updateMany({ where, data: { ...(nameParts && full && { fullName: full }), ...(c.phone !== undefined && { phone: c.phone || null }), ...(newEmail && { email: newEmail }) } })
    await tx.careerApplication.updateMany({ where, data: { ...(nameParts && full && { fullName: full }), ...(c.phone && { mobile: c.phone }), ...(newEmail && { email: newEmail }) } })
    if (newEmail && g.subscriber) await tx.newsletterSubscriber.update({ where: { id: g.subscriber.id }, data: { email: newEmail } })
  })
  for (const k of ["firstName", "lastName", "phone", "newEmail"] as const) if (c[k] !== undefined) changed.push(k === "newEmail" ? "email" : k)
  await logRequest("correct", email, adminId, g.user?.id ?? null, { fields: changed })
  return { ok: true, email: newEmail ?? normal(email) }
}

// ── Erase ─────────────────────────────────────────────────────────────────────

/** The UploadThing key of a stored file, from the scan record or its URL. */
async function fileKeys(urls: string[]): Promise<string[]> {
  if (urls.length === 0) return []
  const scans = await db.fileScan.findMany({ where: { url: { in: urls } }, select: { url: true, fileKey: true } })
  const byUrl = new Map(scans.map(s => [s.url, s.fileKey]))
  return urls.map(u => byUrl.get(u) ?? u.match(/\/f\/([^/?#]+)/)?.[1]).filter((k): k is string => !!k)
}

const urlsIn = (files: unknown): string[] =>
  Array.isArray(files) ? files.map(f => (f as { url?: unknown })?.url).filter((u): u is string => typeof u === "string") : []

/** Deletes everything that needn't be kept and anonymizes what must be.
 *  Staff accounts must be changed to learners first, and nobody can erase
 *  their own account here. */
export async function erasePersonalData(email: string, adminId: string): Promise<Result<{ removed: Record<string, number>; kept: Record<string, number> }>> {
  const g = await gather(email)
  const u = g.user
  if (u && u.role !== "USER") return fail(409, "This is a staff account. Change it to a learner, or remove their staff access, before deleting their data.")
  if (u && u.id === adminId) return fail(409, "You can't delete your own data here.")

  const [submissions, attempts, payments, grades] = u ? await Promise.all([
    db.assignmentSubmission.findMany({ where: { userId: u.id }, select: { id: true, files: true } }),
    db.assessmentAttempt.findMany({ where: { userId: u.id }, select: { id: true, files: true } }),
    db.payment.count({ where: { userId: u.id } }),
    db.courseGrade.count({ where: { userId: u.id } }),
  ]) : [[], [], 0, 0]
  const keptSeats = g.workshops.filter(keptSeat)
  const droppedSeats = g.workshops.filter(w => !keptSeat(w))
  // Transcripts and payments must still say whose they are.
  const keepName = !!u && (u.certificates.length > 0 || payments > 0 || grades > 0)

  const files = [
    ...(u?.profile?.avatar ? [u.profile.avatar] : []),
    ...submissions.flatMap(s => urlsIn(s.files)),
    ...attempts.flatMap(a => urlsIn(a.files)),
    ...g.applications.flatMap(a => [a.resumeUrl, a.coverLetterUrl].filter((x): x is string => !!x)),
  ]
  const keys = await fileKeys(files)
  const placeholder = (id: string) => `erased-${id}@erased.invalid`
  const where = byEmail(email)

  await db.$transaction(async tx => {
    await tx.contactMessage.deleteMany({ where })
    await tx.consultationRequest.deleteMany({ where })
    await tx.careerApplication.deleteMany({ where })
    await tx.newsletterSubscriber.deleteMany({ where })
    await tx.workshopRegistration.deleteMany({ where: { id: { in: droppedSeats.map(w => w.id) } } })
    for (const w of keptSeats) {
      await tx.workshopRegistration.update({ where: { id: w.id }, data: { email: placeholder(w.id), organisation: null } })
      if (w.certificate) await tx.workshopCertificate.update({ where: { id: w.certificate.id }, data: { email: placeholder(w.id) } })
    }
    if (!u) return

    // Kept: enrollments, grades, certificates, payments, refunds, consents and
    // marks. Removed: sign-ins, messages, plans, progress and the work itself.
    await tx.userSession.deleteMany({ where: { userId: u.id } })
    await tx.account.deleteMany({ where: { userId: u.id } })
    await tx.passwordResetToken.deleteMany({ where: { userId: u.id } })
    await tx.notification.deleteMany({ where: { userId: u.id } })
    await tx.studyPlan.deleteMany({ where: { userId: u.id } })
    await tx.lessonProgress.deleteMany({ where: { userId: u.id } })
    await tx.lessonCompletion.deleteMany({ where: { userId: u.id } })
    await tx.assignmentSubmission.updateMany({ where: { userId: u.id }, data: { text: null, linkUrl: null, files: [] } })
    await tx.assessmentAttempt.updateMany({ where: { userId: u.id }, data: { answers: [], files: [], note: null } })
    await tx.profile.updateMany({
      where: { userId: u.id },
      data: {
        ...(keepName ? {} : { firstName: null, lastName: null }),
        avatar: null, bio: null, phone: null, country: null, jobTitle: null, organisation: null, roleType: null,
        interests: [], referralSource: null, emailOptIn: false,
        addressLine1: null, addressLine2: null, city: null, state: null, postalCode: null, dateOfBirth: null,
        language: null, timezone: null,
      },
    })
    await tx.enrollment.updateMany({ where: { userId: u.id }, data: { declineNote: null } })
    await tx.user.update({
      where: { id: u.id },
      data: {
        email: placeholder(u.id), password: null, status: "DISABLED", emailVerified: false,
        emailVerificationToken: null, emailVerificationExpires: null,
      },
    })
  })

  // Files go last: if this fails the rows are already gone, so log and move on.
  if (keys.length) {
    await new UTApi().deleteFiles(keys).catch(err => console.error("[personal-data] file delete failed", err))
    await db.fileScan.deleteMany({ where: { url: { in: files } } })
  }

  const removed = {
    enquiries: g.enquiries.length, consultations: g.consultations.length, careerApplications: g.applications.length,
    newsletter: g.subscriber ? 1 : 0, workshopRegistrations: droppedSeats.length, files: keys.length,
    submissionsCleared: submissions.length,
  }
  const kept = {
    enrollments: u?.enrollments.length ?? 0, certificates: u?.certificates.length ?? 0, payments, grades,
    consents: u?.consents.length ?? 0, paidWorkshopSeats: keptSeats.length,
  }
  await logRequest("erase", email, adminId, u?.id ?? null, { removed, kept, nameKept: keepName })
  return { ok: true, removed, kept }
}
