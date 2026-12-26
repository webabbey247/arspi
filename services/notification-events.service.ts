import "server-only"
import { db } from "@/lib/db"
import { notifyAdmins, notifyProgrammeStaff, notifyUsers } from "@/services/notification.service"
import { sendNoticeEmail } from "@/lib/email"
import { absoluteAppUrl } from "@/lib/app-url"
import { verifyPath, certificateDownloadPath } from "@/lib/certificate-ref"

/**
 * One function per event that raises an in-app alert, so the wording lives in
 * one place and each hook in the app is a single line. Callers wrap these in
 * notifySafely() — an alert must never break the action it reports.
 *
 * Who hears what:
 *   admins       — enquiries, consulting requests, career applications, workshop registrations,
 *                  new students, programme enrolments
 *   instructors  — work to mark and enrolments on their assigned programmes
 *                  (admins instead, while a programme is unassigned)
 *   learners     — their work was marked, their certificate was issued
 */

const fullName = (first?: string | null, last?: string | null, fallback = "Someone") =>
  [first, last].filter(Boolean).join(" ") || fallback

const learnerName = async (userId: string) => {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, profile: { select: { firstName: true, lastName: true } } },
  })
  return u ? fullName(u.profile?.firstName, u.profile?.lastName, u.email) : "A learner"
}

// ── Admin inbox ──────────────────────────────────────────────────────────────

export async function notifyNewEnquiry(e: { firstName: string; lastName: string; email: string; subject: string }) {
  const who = fullName(e.firstName, e.lastName, e.email)
  await notifyAdmins({
    type: "enquiry",
    title: `New enquiry from ${who}`,
    body: `${e.subject.replace(/_/g, " ").toLowerCase().replace(/^\w/, c => c.toUpperCase())} · ${e.email}`,
    link: "/administrator/enquiries",
    context: who,
  })
}

export async function notifyNewConsultation(c: { fullName: string; organisation: string; email: string; serviceArea: string }) {
  await notifyAdmins({
    type: "consultation",
    title: `New proposal request from ${c.fullName}`,
    body: `${c.organisation} · ${c.serviceArea} · ${c.email}`,
    link: "/administrator/consultations",
    context: c.organisation,
  })
}

export async function notifyNewApplication(a: { careerId: string; fullName: string; email: string }) {
  const career = await db.career.findUnique({ where: { id: a.careerId }, select: { title: true } })
  await notifyAdmins({
    type: "career_application",
    title: `New application: ${career?.title ?? "a career posting"}`,
    body: `${a.fullName} (${a.email}) applied.`,
    link: `/administrator/careers/${a.careerId}`,
    context: career?.title ?? null,
  })
}

/** A confirmed workshop registration — free ones at sign-up, paid ones once
 *  Stripe confirms payment. The workshop's own instructor hears too. */
export async function notifyWorkshopRegistration(r: {
  workshopId: string | null; workshopTitle: string; firstName: string; lastName: string; email: string; paid: boolean
}) {
  const who = fullName(r.firstName, r.lastName, r.email)
  const n = {
    type: "workshop_registration",
    title: `New registration: ${r.workshopTitle}`,
    body: `${who} (${r.email}) registered${r.paid ? " and paid" : ""}.`,
    context: r.workshopTitle,
  }
  await notifyAdmins({ ...n, link: r.workshopId ? `/administrator/workshops/${r.workshopId}` : "/administrator/workshops" })
  if (r.workshopId) {
    const w = await db.workshop.findUnique({ where: { id: r.workshopId }, select: { instructorId: true } })
    if (w?.instructorId) await notifyUsers([w.instructorId], { ...n, link: "/instructor/workshops" })
  }
}

export async function notifyNewStudent(u: { id: string; email: string }) {
  await notifyAdmins({
    type: "new_student",
    title: "New student account",
    body: `${u.email} signed up.`,
    link: `/administrator/users/${u.id}`,
    context: u.email,
  })
}

export async function notifyEnrolment(e: { userId: string; courseId: string; paid?: boolean; pending?: boolean }) {
  const course = await db.course.findUnique({ where: { id: e.courseId }, select: { title: true, slug: true, instructorId: true } })
  if (!course) return
  const who = await learnerName(e.userId)
  const n = {
    type: "enrolment",
    title: e.pending ? `Enrollment to review: ${course.title}` : `New enrollment: ${course.title}`,
    body: `${who} enrolled${e.paid ? " (paid)" : ""}${e.pending ? " and is waiting for approval" : ""}.`,
    context: course.title,
  }
  await notifyAdmins({ ...n, link: e.pending ? "/administrator/enrollments" : `/administrator/programs/${course.slug}` })
  if (course.instructorId) await notifyUsers([course.instructorId], { ...n, link: "/instructor/students" })
}

// ── Instructor inbox ─────────────────────────────────────────────────────────

/** A learner handed in work that needs a human to mark it. */
export async function notifySubmission(s: { userId: string; courseId: string; itemTitle: string; kind: "assignment" | "project"; resubmitted?: boolean }) {
  const course = await db.course.findUnique({ where: { id: s.courseId }, select: { title: true, instructorId: true } })
  if (!course) return
  const who = await learnerName(s.userId)
  await notifyProgrammeStaff(s.courseId, {
    type: "submission",
    title: `${s.resubmitted ? "Resubmission" : "New submission"} to mark`,
    body: `${who} submitted “${s.itemTitle}”.`,
    link: course.instructorId ? "/instructor/grading" : "/administrator/grading",
    context: course.title,
  })
}

// ── Learner inbox ────────────────────────────────────────────────────────────

/** Marks were released on an assignment or project. */
export async function notifyMarked(m: {
  userId: string; courseId: string; itemTitle: string
  outcome: "passed" | "returned" | "accepted" | "graded"; scoreText?: string
}) {
  const course = await db.course.findUnique({ where: { id: m.courseId }, select: { title: true, slug: true } })
  if (!course) return
  const verdict = {
    passed:   "You passed.",
    accepted: "It was accepted.",
    returned: "It was returned. You can revise and resubmit.",
    graded:   "It has been graded.",
  }[m.outcome]
  await notifyUsers([m.userId], {
    type: "marked",
    title: `Your work was marked: ${m.itemTitle}`,
    body: [m.scoreText, verdict].filter(Boolean).join(" · "),
    link: `/student/programs/${course.slug}`,
    context: course.title,
  })
}

/** Emails each new certificate of participation with its download and
 *  verify links. One failed send doesn't stop the rest. */
export async function notifyWorkshopCertificates(
  certs: { number: string; recipientName: string; email: string; workshopTitle: string }[],
) {
  const results = await Promise.allSettled(certs.map(c => sendNoticeEmail({
    to:      c.email,
    subject: `Your certificate of participation: ${c.workshopTitle}`,
    heading: `Thank you for attending${c.recipientName ? `, ${c.recipientName.split(" ")[0]}` : ""}!`,
    paragraphs: [
      `Your certificate of participation for ${c.workshopTitle} has been issued.`,
      `Certificate No. ${c.number}.`,
    ],
    cta:      { label: "Download your certificate", url: absoluteAppUrl(certificateDownloadPath(c.number)) },
    footnote: `Anyone can check it is genuine at ${absoluteAppUrl(verifyPath(c.number))}`,
  })))
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error("[notifyWorkshopCertificates] email failed", certs[i].number, r.reason)
  })
}

export async function notifyCertificate(c: { userId: string; courseId: string }) {
  const [course, user, cert] = await Promise.all([
    db.course.findUnique({ where: { id: c.courseId }, select: { title: true } }),
    db.user.findUnique({ where: { id: c.userId }, select: { email: true, profile: { select: { firstName: true } } } }),
    db.certificate.findUnique({ where: { userId_courseId: { userId: c.userId, courseId: c.courseId } }, select: { number: true } }),
  ])
  const title = course?.title ?? "your program"
  await notifyUsers([c.userId], {
    type: "certificate",
    title: "Your certificate is ready",
    body: `Congratulations on completing ${title}.`,
    link: "/student/certificates",
    context: course?.title ?? null,
  })

  // The email is a courtesy on top of the in-app alert: a mail failure is
  // logged, never allowed to undo or block the certificate.
  if (!user?.email) return
  try {
    await sendNoticeEmail({
      to:      user.email,
      subject: `Your certificate for ${title} is ready`,
      heading: `Congratulations${user.profile?.firstName ? `, ${user.profile.firstName}` : ""}!`,
      paragraphs: [
        `You have passed ${title}, and your certificate has been issued.`,
        "You can download it and share its verification link from the Certificates page of your dashboard.",
      ],
      cta: { label: "View your certificate", url: absoluteAppUrl("/student/certificates") },
      footnote: cert ? `Certificate No. ${cert.number}. Anyone can check it is genuine at ${absoluteAppUrl(verifyPath(cert.number))}` : undefined,
    })
  } catch (err) {
    console.error("[notifyCertificate] email failed", err)
  }
}
