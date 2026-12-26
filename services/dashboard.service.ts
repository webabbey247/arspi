import "server-only"
import type { SessionPayload } from "@/types/session"
import { db } from "@/lib/db"
import { personName } from "@/lib/person"
import { getFinishStates } from "@/services/finish-state.service"
import { collectLessonIds, countCompletedLessons, progressPct } from "@/services/lesson-progress.service"
import { listNotifications } from "@/services/notification.service"
import { verifyPath } from "@/lib/certificate-ref"
import { CLOSED_STATUSES, OPEN_STATUSES } from "@/lib/enrollment-status"

/** What each role's home screen shows, gathered in a few queries per screen.
 *  Route handlers only check the role and return these. */

/**
 * GET /api/admin/dashboard — the admin home's numbers and recent items.
 *
 * The dashboard used to download every programme, insight (with full body
 * text), workshop and project just to count them and show five of each.
 * This returns grouped counts plus the five newest of each, narrow columns
 * only — the same wire shapes the page already renders.
 */
export async function getAdminDashboard() {
  const now = new Date()

  const [
    programStatus, insightStatus, workshopPublished, workshopUpcoming, workshopTotal, projectStatus,
    programs, insights, workshops, projects,
  ] = await Promise.all([
    db.course.groupBy({ by: ["status"], _count: { _all: true } }),
    db.insight.groupBy({ by: ["published"], _count: { _all: true } }),
    db.workshop.count({ where: { published: true } }),
    db.workshop.count({ where: { date: { gte: now } } }),
    db.workshop.count(),
    db.project.groupBy({ by: ["status"], _count: { _all: true } }),
    db.course.findMany({
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, title: true, slug: true, status: true, createdAt: true },
    }),
    db.insight.findMany({
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, title: true, slug: true, published: true, createdAt: true, publishedAt: true },
    }),
    db.workshop.findMany({
      where: { date: { gte: now } }, orderBy: { date: "asc" }, take: 5,
      select: { id: true, title: true, slug: true, published: true, date: true, createdAt: true, registered: true },
    }),
    db.project.findMany({
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, title: true, slug: true, status: true, client: true, createdAt: true },
    }),
  ])

  const count = <T extends string | boolean>(rows: { _count: { _all: number } }[], key: (r: never) => T, match: T) =>
    rows.filter(r => key(r as never) === match).reduce((n, r) => n + r._count._all, 0)
  const total = (rows: { _count: { _all: number } }[]) => rows.reduce((n, r) => n + r._count._all, 0)

  return ({
    counts: {
      programs:  { total: total(programStatus), published: count(programStatus, (r: { status: string }) => r.status, "PUBLISHED") },
      insights:  { total: total(insightStatus), published: count(insightStatus, (r: { published: boolean }) => r.published, true) },
      workshops: { total: workshopTotal, published: workshopPublished, upcoming: workshopUpcoming },
      projects:  { total: total(projectStatus), active: count(projectStatus, (r: { status: string }) => r.status, "ACTIVE") },
    },
    programs, insights, projects,
    workshops: workshops.map(w => ({ ...w, date: w.date?.toISOString() ?? null })),
  })
}

/**
 * GET /api/instructor/dashboard — everything the instructor's home screen
 * shows, in one round trip, scoped to the signed-in instructor:
 * their assigned programmes (status, learners, completion, work to mark),
 * the marking queue, recent enrolments, upcoming workshops and recent alerts.
 */
export async function getInstructorDashboard(me: string) {

  const courses = await db.course.findMany({
    where:   { instructorId: me },
    select:  { id: true, title: true, slug: true, status: true, thumbnail: true, submittedForReviewAt: true, curriculum: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  })
  const courseIds = courses.map(c => c.id)
  const now = new Date()

  const [enrollments, progress, pendingAssignments, pendingProjects, workshops, alerts] = await Promise.all([
    courseIds.length
      ? db.enrollment.findMany({
          where:   { courseId: { in: courseIds } },
          select:  { id: true, userId: true, courseId: true, status: true, enrolledAt: true,
                     user: { select: { email: true, profile: { select: { firstName: true, lastName: true } } } } },
          orderBy: { enrolledAt: "desc" },
        })
      : Promise.resolve([]),
    courseIds.length
      ? db.lessonProgress.findMany({ where: { courseId: { in: courseIds } }, select: { userId: true, courseId: true, completedIds: true } })
      : Promise.resolve([]),
    courseIds.length
      ? db.assignmentSubmission.findMany({
          where:   { courseId: { in: courseIds }, status: "SUBMITTED" },
          select:  { id: true, courseId: true, blockTitle: true, submittedAt: true,
                     user: { select: { email: true, profile: { select: { firstName: true, lastName: true } } } } },
          orderBy: { submittedAt: "asc" },
        })
      : Promise.resolve([]),
    courseIds.length
      ? db.assessmentAttempt.findMany({
          where:   { status: "SUBMITTED", voided: false, assessment: { courseId: { in: courseIds }, kind: "PROJECT" } },
          select:  { id: true, submittedAt: true, assessment: { select: { title: true, courseId: true } },
                     user: { select: { email: true, profile: { select: { firstName: true, lastName: true } } } } },
          orderBy: { submittedAt: "asc" },
        })
      : Promise.resolve([]),
    db.workshop.findMany({
      where:   { instructorId: me, date: { gte: new Date(now.getTime() - 86_400_000) } },
      select:  { id: true, title: true, date: true, startTime: true, medium: true, registered: true, published: true },
      orderBy: { date: "asc" },
      take:    4,
    }),
    listNotifications(me, 6),
  ])

  // Completion per enrolment: lessons done ÷ lessons in the programme.
  const lessonsOf = new Map(courses.map(c => [c.id, collectLessonIds(c.curriculum)]))
  const done = new Map(progress.map(p => [`${p.userId}:${p.courseId}`, countCompletedLessons(lessonsOf.get(p.courseId) ?? [], p.completedIds)]))
  const pctFor = (e: { userId: string; courseId: string; status: string }) =>
    progressPct(done.get(`${e.userId}:${e.courseId}`) ?? 0, lessonsOf.get(e.courseId)?.length ?? 0, e.status)

  const toMarkBy = new Map<string, number>()
  for (const a of pendingAssignments) toMarkBy.set(a.courseId, (toMarkBy.get(a.courseId) ?? 0) + 1)
  for (const p of pendingProjects) toMarkBy.set(p.assessment.courseId, (toMarkBy.get(p.assessment.courseId) ?? 0) + 1)
  const titleOf = new Map(courses.map(c => [c.id, c.title]))

  const active = enrollments.filter(e => OPEN_STATUSES.has(e.status))
  const programmes = courses.map(c => {
    const mine = active.filter(e => e.courseId === c.id)
    const avg = mine.length ? Math.round(mine.reduce((s, e) => s + pctFor(e), 0) / mine.length) : null
    return {
      id: c.id, title: c.title, slug: c.slug, thumbnail: c.thumbnail,
      state: c.submittedForReviewAt ? "awaiting" : c.status === "PUBLISHED" ? "live" : "draft",
      learners: mine.length,
      avgCompletion: avg,
      toMark: toMarkBy.get(c.id) ?? 0,
      updatedAt: c.updatedAt.toISOString(),
    }
  })

  const queue = [
    ...pendingAssignments.map(a => ({
      id: a.id, kind: "assignment" as const, title: a.blockTitle ?? "Assignment",
      programme: titleOf.get(a.courseId) ?? "", learner: personName(a.user), submittedAt: a.submittedAt.toISOString(),
    })),
    ...pendingProjects.map(p => ({
      id: p.id, kind: "project" as const, title: p.assessment.title,
      programme: titleOf.get(p.assessment.courseId) ?? "", learner: personName(p.user), submittedAt: p.submittedAt?.toISOString() ?? now.toISOString(),
    })),
  ].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))

  const avgAll = active.length ? Math.round(active.reduce((s, e) => s + pctFor(e), 0) / active.length) : null

  return ({
    stats: {
      programmes: {
        total: courses.length,
        live: programmes.filter(p => p.state === "live").length,
        draft: programmes.filter(p => p.state === "draft").length,
        awaiting: programmes.filter(p => p.state === "awaiting").length,
      },
      learners: {
        total: new Set(active.map(e => e.userId)).size,
        active: active.filter(e => e.status === "ACTIVE").length,
        completed: active.filter(e => e.status === "COMPLETED").length,
      },
      toMark: { total: queue.length, assignments: pendingAssignments.length, projects: pendingProjects.length },
      avgCompletion: avgAll,
    },
    programmes,
    queue: queue.slice(0, 6),
    recentEnrolments: enrollments.slice(0, 5).map(e => ({
      id: e.id, learner: personName(e.user), programme: titleOf.get(e.courseId) ?? "", enrolledAt: e.enrolledAt.toISOString(), progress: pctFor(e),
    })),
    workshops: workshops.map(w => ({ ...w, date: w.date?.toISOString() ?? null })),
    activity: alerts.items,
  })
}

/** GET /api/instructor/students — every learner enrolled in a programme
 *  assigned to the signed-in instructor, one row per enrolment, with lesson
 *  progress, the course grade (if graded), and how much of their work is
 *  waiting to be marked. Scoped to the instructor's own programmes only. */
export async function getInstructorStudents(me: string) {

  const courses = await db.course.findMany({
    where:  { instructorId: me },
    select: { id: true, title: true, slug: true, curriculum: true, gradingEnabled: true },
  })
  if (courses.length === 0) return ({ students: [], programmes: [] })
  const courseIds = courses.map(c => c.id)
  const lessonsOf = new Map(courses.map(c => [c.id, collectLessonIds(c.curriculum)]))

  // Four queries for the whole list, rather than several per learner.
  const [enrollments, progress, grades, pendingAssignments, pendingProjects] = await Promise.all([
    db.enrollment.findMany({
      where:   { courseId: { in: courseIds } },
      include: { user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true, avatar: true } } } } },
      orderBy: { enrolledAt: "desc" },
    }),
    db.lessonProgress.findMany({ where: { courseId: { in: courseIds } }, select: { userId: true, courseId: true, completedIds: true } }),
    db.courseGrade.findMany({ where: { courseId: { in: courseIds } }, select: { userId: true, courseId: true, finalMarks: true, passed: true } }),
    db.assignmentSubmission.groupBy({
      by: ["userId", "courseId"], where: { courseId: { in: courseIds }, status: "SUBMITTED" }, _count: { _all: true },
    }),
    db.assessmentAttempt.findMany({
      where:  { status: "SUBMITTED", voided: false, assessment: { courseId: { in: courseIds }, kind: "PROJECT" } },
      select: { userId: true, assessment: { select: { courseId: true } } },
    }),
  ])

  const key = (u: string, c: string) => `${u}:${c}`
  const done = new Map(progress.map(p => [key(p.userId, p.courseId), countCompletedLessons(lessonsOf.get(p.courseId) ?? [], p.completedIds)]))
  const gradeBy = new Map(grades.map(g => [key(g.userId, g.courseId), g]))
  const pending = new Map<string, number>()
  for (const a of pendingAssignments) pending.set(key(a.userId, a.courseId), a._count._all)
  for (const p of pendingProjects) {
    const k = key(p.userId, p.assessment.courseId)
    pending.set(k, (pending.get(k) ?? 0) + 1)
  }
  const courseById = new Map(courses.map(c => [c.id, c]))

  return ({
    programmes: courses.map(c => ({ id: c.id, title: c.title })),
    students: enrollments.map(e => {
      const k = key(e.userId, e.courseId)
      const total = lessonsOf.get(e.courseId)?.length ?? 0
      const completed = done.get(k) ?? 0
      const course = courseById.get(e.courseId)!
      const grade = gradeBy.get(k)
      return {
        enrollmentId: e.id,
        status: e.status,
        enrolledAt: e.enrolledAt.toISOString(),
        completedAt: e.completedAt?.toISOString() ?? null,
        progressPct: progressPct(completed, total, e.status),
        lessonsDone: completed,
        lessonsTotal: total,
        grade: course.gradingEnabled && grade ? { finalMarks: grade.finalMarks, passed: grade.passed } : null,
        pendingMarking: pending.get(k) ?? 0,
        programme: { id: course.id, title: course.title, slug: course.slug },
        student: {
          id: e.user.id,
          email: e.user.email,
          name: personName(e.user),
          avatar: e.user.profile?.avatar ?? null,
        },
      }
    }),
  })
}

/** GET /api/student/dashboard — everything the student dashboard overview needs
 *  in one round-trip: stat counts, a "continue learning" prompt, recent
 *  programs, recent/upcoming workshops, and this month's registered workshops
 *  for the calendar widget. */
export async function getStudentDashboard(session: SessionPayload) {

  const [enrollments, registrations, certificates] = await Promise.all([
    db.enrollment.findMany({
      where:   { userId: session.sub },
      include: {
        course: {
          select: {
            id: true, title: true, slug: true, thumbnail: true, tagline: true,
            level: true, curriculum: true, gradingEnabled: true,
          },
        },
      },
      orderBy: { enrolledAt: "desc" },
    }),
    db.workshopRegistration.findMany({
      where:   { email: { equals: session.email, mode: "insensitive" }, status: { not: "CANCELLED" } },
      include: {
        workshop: {
          select: { id: true, title: true, slug: true, date: true, startTime: true, endTime: true, coverImage: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.certificate.findMany({
      where:   { userId: session.sub },
      include: { course: { select: { title: true, slug: true } } },
      orderBy: { issuedAt: "desc" },
    }),
  ])

  const courseIds = enrollments.map(e => e.courseId)
  const progressRows = await db.lessonProgress.findMany({
    where: { userId: session.sub, courseId: { in: courseIds } },
  })
  const progressByCourse = new Map(progressRows.map(p => [p.courseId, { ids: (p.completedIds as string[]) ?? [], updatedAt: p.updatedAt }]))

  const finish = await getFinishStates(session.sub, enrollments.map(e => ({
    courseId: e.courseId, status: e.status, curriculum: e.course.curriculum,
    gradingEnabled: e.course.gradingEnabled, completedIds: progressByCourse.get(e.courseId)?.ids ?? [],
  })))

  const programs = enrollments.map(e => {
    const allLessonIds   = collectLessonIds(e.course.curriculum)
    const progress       = progressByCourse.get(e.courseId)
    const completedCount = countCompletedLessons(allLessonIds, progress?.ids)
    return {
      enrollmentId: e.id,
      status:       e.status,
      enrolledAt:   e.enrolledAt,
      completedAt:  e.completedAt,
      course: {
        id: e.course.id, title: e.course.title, slug: e.course.slug,
        thumbnail: e.course.thumbnail, tagline: e.course.tagline, level: e.course.level,
      },
      totalLessons:     allLessonIds.length,
      completedLessons: completedCount,
      lastTouchedAt:    progress?.updatedAt ?? e.enrolledAt,
      finish:           finish.get(e.courseId) ?? { state: "in_progress" as const, lessonId: null },
    }
  })

  // "Continue learning" — prefer the ACTIVE (not completed) program most
  // recently touched (a lesson marked complete). Many programs don't have
  // lesson-level curriculum yet (totalLessons === 0), so fall back to the
  // most-recently-enrolled ACTIVE program in that case — still worth a
  // "pick up where you left off" prompt, just without a progress bar.
  const active = programs.filter(p => p.status === "ACTIVE")
  const withLessons = active
    .filter(p => p.totalLessons > 0)
    .sort((a, b) => b.lastTouchedAt.getTime() - a.lastTouchedAt.getTime())
  const withoutLessons = active
    .filter(p => p.totalLessons === 0)
    .sort((a, b) => b.enrolledAt.getTime() - a.enrolledAt.getTime())
  const continueLearning = withLessons[0] ?? withoutLessons[0] ?? null

  const now = new Date()
  const upcomingRegs = registrations.filter(r => r.workshop?.date && new Date(r.workshop.date) >= now)
  const pastRegs      = registrations.filter(r => !r.workshop?.date || new Date(r.workshop.date) < now)

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const calendarWorkshops = registrations
    .filter(r => r.workshop?.date)
    .filter(r => {
      const d = new Date(r.workshop!.date!)
      return d >= monthStart && d < monthEnd
    })
    .map(r => ({
      id: r.workshop!.id, title: r.workshop!.title, slug: r.workshop!.slug,
      date: r.workshop!.date!.toISOString(),
    }))

  const lessonsTotal     = programs.reduce((sum, p) => sum + p.totalLessons, 0)
  const lessonsCompleted = programs.reduce((sum, p) => sum + p.completedLessons, 0)

  /** Every event here carries a real timestamp. Note there is no per-lesson
   *  completion history to draw on — the player stores progress as a JSON
   *  array on LessonProgress with a single updatedAt — so "picked up again"
   *  is one event per programme, not one per lesson, and no per-day
   *  activity series is possible without a schema change. */
  const activity = [
    ...programs.flatMap(p => {
      const href = `/student/programs/${p.course.slug}`
      const rows: { id: string; kind: "enrolled" | "completed" | "progress"; title: string; href: string; at: string }[] = [{
        id: `enrol-${p.enrollmentId}`, kind: "enrolled" as const,
        title: p.course.title, href, at: p.enrolledAt.toISOString(),
      }]
      if (p.completedAt) {
        rows.push({
          id: `done-${p.enrollmentId}`, kind: "completed" as const,
          title: p.course.title, href, at: p.completedAt.toISOString(),
        })
      }
      if (p.completedLessons > 0 && p.lastTouchedAt > p.enrolledAt) {
        rows.push({
          id: `touch-${p.enrollmentId}`, kind: "progress" as const,
          title: p.course.title, href, at: p.lastTouchedAt.toISOString(),
        })
      }
      return rows
    }),
    ...certificates.map(c => ({
      id: `cert-${c.id}`, kind: "certificate" as const,
      title: c.course.title, href: verifyPath(c.number), at: c.issuedAt.toISOString(),
    })),
    ...registrations.map(r => ({
      id: `reg-${r.id}`, kind: "workshop" as const,
      title: r.workshop?.title ?? r.workshopTitle,
      href: r.workshop?.slug ? `/workshop/${r.workshop.slug}` : null,
      at: r.createdAt.toISOString(),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10)

  return ({
    student: {
      firstName: session.firstName,
      name: [session.firstName, session.lastName].filter(Boolean).join(" ") || session.email,
    },
    activity,
    lessons: { completed: lessonsCompleted, total: lessonsTotal },
    programProgress: programs
      .filter(p => !CLOSED_STATUSES.has(p.status) && p.totalLessons > 0)
      .map(p => ({
        id: p.enrollmentId, title: p.course.title, slug: p.course.slug,
        completedLessons: p.completedLessons, totalLessons: p.totalLessons,
        status: p.status, lastTouchedAt: p.lastTouchedAt.toISOString(),
        finish: p.finish,
      }))
      .sort((a, b) => (b.completedLessons / b.totalLessons) - (a.completedLessons / a.totalLessons))
      .slice(0, 6),
    stats: {
      programs: {
        total:     programs.length,
        active:    programs.filter(p => p.status === "ACTIVE").length,
        completed: programs.filter(p => p.status === "COMPLETED").length,
        thisMonth: programs.filter(p => p.enrolledAt >= monthStart).length,
      },
      workshops:    { total: registrations.length, upcoming: upcomingRegs.length, past: pastRegs.length },
      certificates: {
        total:     certificates.length,
        thisMonth: certificates.filter(c => c.issuedAt >= monthStart).length,
      },
    },
    continueLearning: continueLearning ? {
      courseId: continueLearning.course.id, title: continueLearning.course.title, slug: continueLearning.course.slug,
      thumbnail: continueLearning.course.thumbnail,
      completedLessons: continueLearning.completedLessons, totalLessons: continueLearning.totalLessons,
      finish: continueLearning.finish,
    } : null,
    recentPrograms: programs.slice(0, 5).map(p => ({
      id: p.enrollmentId, title: p.course.title, slug: p.course.slug, thumbnail: p.course.thumbnail,
      level: p.course.level, status: p.status, enrolledAt: p.enrolledAt.toISOString(),
      completedLessons: p.completedLessons, totalLessons: p.totalLessons,
    })),
    recentWorkshops: pastRegs.slice(0, 5).map(r => ({
      id: r.id, title: r.workshop?.title ?? r.workshopTitle, slug: r.workshop?.slug ?? null,
      date: r.workshop?.date?.toISOString() ?? null, status: r.status,
    })),
    upcomingWorkshops: upcomingRegs
      .sort((a, b) => new Date(a.workshop!.date!).getTime() - new Date(b.workshop!.date!).getTime())
      .slice(0, 5)
      .map(r => ({
        id: r.id, title: r.workshop?.title ?? r.workshopTitle, slug: r.workshop?.slug ?? null,
        date: r.workshop?.date?.toISOString() ?? null, startTime: r.workshop?.startTime ?? null, status: r.status,
      })),
    calendarWorkshops,
  })
}

/** GET /api/student/programs — list the logged-in student's enrolled programs, with progress. */
export async function getStudentPrograms(session: SessionPayload) {

  const enrollments = await db.enrollment.findMany({
    where:   { userId: session.sub },
    include: {
      course: {
        select: {
          id: true, title: true, slug: true, thumbnail: true, tagline: true,
          excerpt: true, level: true, curriculum: true, gradingEnabled: true,
          instructor: { select: { email: true, profile: { select: { firstName: true, lastName: true } } } },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  })

  const courseIds = enrollments.map(e => e.courseId)
  const [progressRows, certificates] = await Promise.all([
    db.lessonProgress.findMany({ where: { userId: session.sub, courseId: { in: courseIds } } }),
    db.certificate.findMany({ where: { userId: session.sub, courseId: { in: courseIds } }, select: { courseId: true, verifyCode: true } }),
  ])
  const progressByCourse = new Map(progressRows.map(p => [p.courseId, (p.completedIds as string[]) ?? []]))
  const certByCourse = new Map(certificates.map(c => [c.courseId, c.verifyCode]))
  const finish = await getFinishStates(session.sub, enrollments.map(e => ({
    courseId: e.courseId, status: e.status, curriculum: e.course.curriculum,
    gradingEnabled: e.course.gradingEnabled, completedIds: progressByCourse.get(e.courseId) ?? [],
  })))

  const programs = enrollments.map(e => {
    const allLessonIds  = collectLessonIds(e.course.curriculum)
    const completedIds  = progressByCourse.get(e.courseId) ?? []
    const completedCount = countCompletedLessons(allLessonIds, completedIds)
    return {
      enrollmentId:  e.id,
      status:        e.status,
      enrolledAt:    e.enrolledAt.toISOString(),
      completedAt:   e.completedAt?.toISOString() ?? null,
      studentRating: e.studentRating,
      favorited:     e.favorited,
      archived:      e.archived,
      course: {
        id: e.course.id, title: e.course.title, slug: e.course.slug,
        thumbnail: e.course.thumbnail, tagline: e.course.tagline, excerpt: e.course.excerpt,
        level: e.course.level,
        instructor: {
          name: e.course.instructor ? personName(e.course.instructor) : "ARPS Institute",
        },
      },
      totalLessons:     allLessonIds.length,
      completedLessons: completedCount,
      certificateCode:  certByCourse.get(e.courseId) ?? null,
      finish:           finish.get(e.courseId) ?? { state: "in_progress", lessonId: null },
    }
  })

  return ({ programs })
}
