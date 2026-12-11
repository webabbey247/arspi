import "server-only"
import type { Prisma, ProgramRevision, RevisionKind } from "@prisma/client"
import { db } from "@/lib/db"
import {
  EDITABLE_FIELDS, editModeFor, structuralChanges,
  type EditMode, type InstructorProgramInput, type ProgramContent,
} from "@/lib/program-edit"
import { resolveFacilitatorSelection } from "@/services/facilitator.service"
import { activeAdmins, notifyUsers } from "@/services/notification.service"
import { sendNoticeEmail } from "@/lib/email"
import { absoluteAppUrl } from "@/lib/app-url"

export const KIND_LABEL: Record<RevisionKind, string> = {
  MINOR: "Minor edit", MAJOR: "Major edit", FULL: "Major edit",
}

/** Where an admin reviews a request. */
export const reviewLink = (revisionId: string) => `/administrator/programs/edit-requests/${revisionId}`

/** Email is best-effort: the in-app alert is the record. */
async function safeEmail(fn: () => Promise<void>) {
  try { await fn() } catch (e) { console.error("[edit request email]", e) }
}

/** A request still being worked on or waiting for a decision. */
export const OPEN_STATUSES = ["DRAFT", "SUBMITTED", "CHANGES_REQUESTED"] as const
/** Statuses in which the instructor can still change the copy. */
const EDITABLE_STATUSES = ["DRAFT", "CHANGES_REQUESTED"] as const

type Fail = { ok: false; status: number; error: string; problems?: string[] }
const fail = (status: number, error: string, problems?: string[]): Fail => ({ ok: false, status, error, problems })

/**
 * Learners tied to each programme: anyone with an ACTIVE enrolment, plus
 * anyone who has paid for it (succeeded, not refunded) and hasn't finished
 * or dropped it. Completed and dropped learners aren't affected by a
 * structural change, so they don't count. While this is above zero a
 * programme takes minor edits only and can't be taken off the site.
 */
export async function activeLearnerCounts(courseIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>(courseIds.map(id => [id, 0]))
  if (courseIds.length === 0) return out
  const [active, paid, finished] = await Promise.all([
    db.enrollment.findMany({ where: { courseId: { in: courseIds }, status: "ACTIVE" }, select: { courseId: true, userId: true } }),
    db.payment.findMany({ where: { courseId: { in: courseIds }, status: "SUCCEEDED" }, select: { courseId: true, userId: true } }),
    db.enrollment.findMany({ where: { courseId: { in: courseIds }, status: { in: ["COMPLETED", "DROPPED"] } }, select: { courseId: true, userId: true } }),
  ])
  const done = new Set(finished.map(e => `${e.courseId}|${e.userId}`))
  const people = new Map<string, Set<string>>()
  for (const r of [...active, ...paid.filter(p => !done.has(`${p.courseId}|${p.userId}`))]) {
    if (!people.has(r.courseId)) people.set(r.courseId, new Set())
    people.get(r.courseId)!.add(r.userId)
  }
  for (const [id, set] of people) out.set(id, set.size)
  return out
}

export async function activeLearnerCount(courseId: string) {
  return (await activeLearnerCounts([courseId])).get(courseId) ?? 0
}

const contentSelect = Object.fromEntries(EDITABLE_FIELDS.map(f => [f, true])) as Record<string, true>

/** The live values of every instructor-editable field. */
export async function liveContent(courseId: string): Promise<ProgramContent | null> {
  const row = await db.course.findUnique({ where: { id: courseId }, select: contentSelect })
  return row ? normalise(row as Record<string, unknown>) : null
}

function normalise(row: Record<string, unknown>): ProgramContent {
  const out: Record<string, unknown> = {}
  for (const f of EDITABLE_FIELDS) out[f] = row[f] ?? null
  return out as ProgramContent
}

export async function getEditState(courseId: string) {
  const [course, active, open] = await Promise.all([
    db.course.findUnique({ where: { id: courseId }, select: { status: true } }),
    activeLearnerCount(courseId),
    getOpenRevision(courseId),
  ])
  if (!course) return null
  return { mode: editModeFor(course.status, active) as EditMode, activeLearners: active, revision: open }
}

export function getOpenRevision(courseId: string) {
  return db.programRevision.findFirst({
    where:   { courseId, status: { in: [...OPEN_STATUSES] } },
    orderBy: { createdAt: "desc" },
  })
}

/**
 * Starts an edit request on a published programme: a copy of the live
 * content the instructor edits until an admin approves it.
 * `kind` must match the programme: MINOR while learners are active, FULL
 * otherwise. MAJOR is never available while learners are active.
 */
export async function startRevision(courseId: string, authorId: string, kind: RevisionKind, note?: string) {
  const course = await db.course.findUnique({ where: { id: courseId }, select: { status: true, updatedAt: true } })
  if (!course) return fail(404, "Program not found.")
  const active = await activeLearnerCount(courseId)
  const mode = editModeFor(course.status, active)
  if (mode === "direct") return fail(409, "This programme isn't published yet, so you can edit it directly.")
  if (mode === "minor_only" && kind !== "MINOR") {
    return fail(409, `${active} active or paid learner${active === 1 ? " is" : "s are"} tied to this programme, so only a minor edit is possible.`)
  }

  const existing = await getOpenRevision(courseId)
  if (existing) {
    // Reopening an open request may switch it between minor and major, as
    // long as it's still being edited (not waiting for review).
    const wanted: RevisionKind = kind === "MINOR" ? "MINOR" : "MAJOR"
    const current: RevisionKind = existing.kind === "MINOR" ? "MINOR" : "MAJOR"
    if (wanted !== current && (EDITABLE_STATUSES as readonly string[]).includes(existing.status)) {
      const revision = await db.programRevision.update({ where: { id: existing.id }, data: { kind: wanted } })
      return { ok: true as const, revision, existing: true }
    }
    return { ok: true as const, revision: existing, existing: true }
  }

  const content = await liveContent(courseId)
  if (!content) return fail(404, "Program not found.")
  try {
    const revision = await db.programRevision.create({
      data: {
        courseId, authorId, kind: kind === "MINOR" ? "MINOR" : "MAJOR",
        content: content as Prisma.InputJsonValue,
        baseContent: content as Prisma.InputJsonValue,
        baseUpdatedAt: course.updatedAt,
        note: note?.trim().slice(0, 2000) || null,
      },
    })
    return { ok: true as const, revision, existing: false }
  } catch (e) {
    // Two tabs started one at once: the partial unique index kept one.
    const again = await getOpenRevision(courseId)
    if (again) return { ok: true as const, revision: again, existing: true }
    throw e
  }
}

async function editableRevision(revisionId: string, courseId: string) {
  const rev = await db.programRevision.findUnique({ where: { id: revisionId } })
  if (!rev || rev.courseId !== courseId) return fail(404, "Edit request not found.")
  if (!(EDITABLE_STATUSES as readonly string[]).includes(rev.status)) {
    return fail(409, rev.status === "SUBMITTED"
      ? "This edit request is waiting for review. Withdraw it to make more changes."
      : "This edit request is closed.")
  }
  return { ok: true as const, rev }
}

/** Saves changes to the pending copy. The live programme is untouched. */
export async function saveRevision(courseId: string, revisionId: string, input: InstructorProgramInput) {
  const found = await editableRevision(revisionId, courseId)
  if (!found.ok) return found
  if (input.facilitators !== undefined) input.facilitators = await resolveFacilitatorSelection(input.facilitators)

  const content = { ...(found.rev.content as Record<string, unknown>) }
  for (const f of EDITABLE_FIELDS) if (input[f] !== undefined) content[f] = input[f]
  const revision = await db.programRevision.update({
    where: { id: revisionId },
    data:  { content: content as Prisma.InputJsonValue },
  })
  return { ok: true as const, revision }
}

/**
 * Checks a request can go to review: minor requests (and any request on a
 * programme that has gained active learners since it was started) must not
 * change the structure. Returns the list of things to undo when it does.
 */
export async function checkRevision(rev: Pick<ProgramRevision, "courseId" | "kind" | "content" | "baseContent">) {
  const live = await liveContent(rev.courseId)
  const course = await db.course.findUnique({ where: { id: rev.courseId }, select: { status: true } })
  if (!live || !course) return { ok: false as const, problems: ["The programme no longer exists."], minorOnly: true }
  const active = await activeLearnerCount(rev.courseId)
  const minorOnly = rev.kind === "MINOR" || editModeFor(course.status, active) === "minor_only"
  // Compare with the live programme, not the base: that is what approval replaces.
  const problems = minorOnly ? structuralChanges(live, rev.content as Partial<ProgramContent>) : []
  return { ok: problems.length === 0, problems, minorOnly, activeLearners: active }
}

export async function submitRevision(courseId: string, revisionId: string, note?: string) {
  const found = await editableRevision(revisionId, courseId)
  if (!found.ok) return found
  const check = await checkRevision(found.rev)
  if (!check.ok) {
    return fail(422, check.activeLearners && found.rev.kind !== "MINOR"
      ? "Learners have enrolled since you started, so only wording changes can go through. Undo these first:"
      : "A minor edit can only change wording. Undo these first:", check.problems)
  }
  const live = await liveContent(courseId)
  const unchanged = live && EDITABLE_FIELDS.every(f =>
    JSON.stringify(live[f] ?? null) === JSON.stringify((found.rev.content as Record<string, unknown>)[f] ?? null))
  if (unchanged) return fail(422, "There are no changes to submit yet.")

  const revision = await db.programRevision.update({
    where: { id: revisionId },
    data:  {
      status: "SUBMITTED", submittedAt: new Date(),
      ...(note !== undefined && { note: note.trim().slice(0, 2000) || null }),
    },
    include: {
      course: { select: { title: true } },
      author: { select: { email: true, profile: { select: { firstName: true, lastName: true } } } },
    },
  })

  const who = revision.author
    ? [revision.author.profile?.firstName, revision.author.profile?.lastName].filter(Boolean).join(" ") || revision.author.email
    : "An instructor"
  const title = revision.course.title
  const kind = KIND_LABEL[revision.kind].toLowerCase()
  const link = reviewLink(revision.id)
  const admins = await activeAdmins()
  await notifyUsers(admins.map(a => a.id), {
    type: "program_edit_submitted",
    context: title,
    title: `Edit request for ${title}`,
    body: `${who} submitted a ${kind}${revision.note ? ` — "${revision.note.slice(0, 140)}"` : ""}`,
    link,
  }).catch(e => console.error("[edit request notice]", e))
  if (admins.length > 0) {
    await safeEmail(() => sendNoticeEmail({
      to: admins.map(a => a.email),
      subject: `Edit request: ${title}`,
      heading: "A live programme has an edit request",
      paragraphs: [
        `${who} has submitted a ${kind} to "${title}".`,
        ...(revision.note ? [`Their note: ${revision.note}`] : []),
        "Compare the changes with the live programme, then approve, request changes or reject.",
      ],
      cta: { label: "Review the changes", url: absoluteAppUrl(link) },
    }))
  }
  return { ok: true as const, revision }
}

/** The instructor takes a request back: from SUBMITTED it returns to DRAFT
 *  so they can keep editing; `discard` closes it for good. */
export async function withdrawRevision(courseId: string, revisionId: string, discard: boolean) {
  const rev = await db.programRevision.findUnique({ where: { id: revisionId } })
  if (!rev || rev.courseId !== courseId) return fail(404, "Edit request not found.")
  if (!(OPEN_STATUSES as readonly string[]).includes(rev.status)) return fail(409, "This edit request is closed.")
  const revision = await db.programRevision.update({
    where: { id: revisionId },
    data:  discard ? { status: "WITHDRAWN", decidedAt: new Date() } : { status: "DRAFT", submittedAt: null },
  })
  return { ok: true as const, revision }
}

// ── Admin review ───────────────────────────────────────────────────────────

const personSelect = { select: { email: true, profile: { select: { firstName: true, lastName: true } } } } as const
type Person = { email: string; profile: { firstName: string | null; lastName: string | null } | null } | null
const nameOf = (u: Person) => !u ? "An instructor" : [u.profile?.firstName, u.profile?.lastName].filter(Boolean).join(" ") || u.email

/** Requests for the admin list. Defaults to those awaiting a decision. */
export async function listRevisions(status?: string) {
  const where: Prisma.ProgramRevisionWhereInput =
    !status || status === "SUBMITTED" ? { status: "SUBMITTED" }
    : status === "open" ? { status: { in: [...OPEN_STATUSES] } }
    : status === "all" ? {}
    : { status: status as ProgramRevision["status"] }
  const rows = await db.programRevision.findMany({
    where,
    orderBy: [{ submittedAt: "desc" }, { updatedAt: "desc" }],
    take: 200,
    select: {
      id: true, kind: true, status: true, note: true, submittedAt: true, decidedAt: true, updatedAt: true,
      course: { select: { id: true, title: true, slug: true, thumbnail: true } },
      author: personSelect,
    },
  })
  const counts = await db.programRevision.groupBy({ by: ["status"], _count: { _all: true } })
  return {
    revisions: rows.map(r => ({ ...r, author: r.author ? { name: nameOf(r.author) } : null })),
    counts: Object.fromEntries(counts.map(c => [c.status, c._count._all])) as Record<string, number>,
  }
}

/** Everything the comparison screen needs. */
export async function getRevisionForReview(revisionId: string) {
  const rev = await db.programRevision.findUnique({
    where: { id: revisionId },
    include: {
      course: { select: { id: true, title: true, slug: true, status: true, updatedAt: true } },
      author: personSelect,
      reviewer: personSelect,
    },
  })
  if (!rev) return null
  const [live, check] = await Promise.all([liveContent(rev.courseId), checkRevision(rev)])
  return {
    id: rev.id, kind: rev.kind, status: rev.status, note: rev.note,
    submittedAt: rev.submittedAt, decidedAt: rev.decidedAt, decisionNote: rev.decisionNote,
    createdAt: rev.createdAt, updatedAt: rev.updatedAt,
    course: { id: rev.course.id, title: rev.course.title, slug: rev.course.slug, status: rev.course.status },
    author: rev.author ? { name: nameOf(rev.author), email: rev.author.email } : null,
    reviewer: rev.reviewer ? { name: nameOf(rev.reviewer) } : null,
    content: rev.content as ProgramContent,
    baseContent: rev.baseContent as ProgramContent,
    liveContent: live,
    /** The live programme was edited after the instructor started. */
    liveChangedSince: rev.course.updatedAt.getTime() > rev.baseUpdatedAt.getTime(),
    check,
  }
}

async function tellAuthor(rev: { id: string; authorId: string | null; course: { title: string; slug: string } },
                          kind: "approved" | "changes" | "rejected", note: string | null) {
  if (!rev.authorId) return
  const author = await db.user.findUnique({ where: { id: rev.authorId }, select: { email: true } })
  const t = rev.course.title
  const copy = {
    approved: { title: `Your edit to ${t} was approved`, body: "The changes are now live.", subject: `Edit approved: ${t}`,
                heading: "Your edit was approved", line: `Your changes to "${t}" have been approved and are now live.` },
    changes:  { title: `Changes requested on your edit to ${t}`, body: note ?? "Open the edit request to see what to change.", subject: `Changes requested: ${t}`,
                heading: "An administrator asked for changes", line: `An administrator reviewed your edit to "${t}" and asked for changes before approving it.` },
    rejected: { title: `Your edit to ${t} was not approved`, body: note ?? "The live programme stays as it was.", subject: `Edit not approved: ${t}`,
                heading: "Your edit was not approved", line: `Your edit to "${t}" was not approved. The live programme stays as it was.` },
  }[kind]
  const link = kind === "approved" ? `/programs/${rev.course.slug}` : "/instructor/programs"
  await notifyUsers([rev.authorId], {
    type: `program_edit_${kind}`, context: t, title: copy.title, body: copy.body.slice(0, 200), link,
  }).catch(e => console.error("[edit decision notice]", e))
  if (author?.email) {
    const email = author.email
    await safeEmail(() => sendNoticeEmail({
      to: email, subject: copy.subject, heading: copy.heading,
      paragraphs: [copy.line, ...(note ? [`Their note: ${note}`] : [])],
      cta: { label: kind === "approved" ? "Open the programme" : "Open My Programs", url: absoluteAppUrl(link) },
    }))
  }
}

const loadForDecision = (id: string) => db.programRevision.findUnique({
  where: { id }, include: { course: { select: { title: true, slug: true, updatedAt: true, gradingEnabled: true } } },
})

/**
 * Replaces the live programme with the request's content in one update.
 * Refuses if the live programme changed after the request was started,
 * unless `confirmStale` is set, and re-runs the minor-only check.
 */
export async function approveRevision(revisionId: string, reviewerId: string, opts: { confirmStale?: boolean; note?: string } = {}) {
  const rev = await loadForDecision(revisionId)
  if (!rev) return fail(404, "Edit request not found.")
  if (rev.status !== "SUBMITTED") return fail(409, "Only a submitted edit request can be approved.")
  if (!opts.confirmStale && rev.course.updatedAt.getTime() > rev.baseUpdatedAt.getTime()) {
    return { ...fail(409, "The live programme was changed after this edit request was started. Approving replaces those changes."), stale: true }
  }
  const check = await checkRevision(rev)
  if (!check.ok) return fail(422, "Learners are taking this programme, so only wording changes can be approved.", check.problems)

  // Lazy import: program.service pulls in next/cache, which only resolves
  // inside the app, not in scripts that use this module for the read paths.
  const { updateProgram } = await import("@/services/program.service")
  const content = rev.content as Record<string, unknown>
  const input: Record<string, unknown> = {}
  for (const f of EDITABLE_FIELDS) if (content[f] !== undefined) input[f] = content[f]
  const result = await updateProgram(rev.courseId, input)
  if (!result.success) return fail(409, result.error)

  const note = opts.note?.trim().slice(0, 2000) || null
  // Close the request whatever happens next: the live programme has changed.
  await db.programRevision.update({
    where: { id: revisionId },
    data:  { status: "APPROVED", reviewerId, decidedAt: new Date(), decisionNote: note },
  })
  if (rev.course.gradingEnabled) {
    const { recomputeCourseGradesForAll } = await import("@/services/assessment.service")
    await recomputeCourseGradesForAll(rev.courseId).catch(e => console.error("[grade recompute]", e))
  }
  await tellAuthor({ ...rev, course: { title: result.data.title, slug: result.data.slug } }, "approved", note)
  return { ok: true as const, slug: result.data.slug }
}

/** Sends the request back to the instructor (CHANGES_REQUESTED) or closes it (REJECTED). */
export async function decideRevision(revisionId: string, reviewerId: string, decision: "changes" | "reject", note: string) {
  const clean = note.trim().slice(0, 2000)
  if (!clean) return fail(400, decision === "changes" ? "Tell the instructor what to change." : "Give the instructor a reason.")
  const rev = await loadForDecision(revisionId)
  if (!rev) return fail(404, "Edit request not found.")
  if (rev.status !== "SUBMITTED") return fail(409, "Only a submitted edit request can be reviewed.")
  await db.programRevision.update({
    where: { id: revisionId },
    data: {
      status: decision === "changes" ? "CHANGES_REQUESTED" : "REJECTED",
      reviewerId, decisionNote: clean,
      ...(decision === "reject" && { decidedAt: new Date() }),
    },
  })
  await tellAuthor(rev, decision === "changes" ? "changes" : "rejected", clean)
  return { ok: true as const }
}
