import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/session"
import { getProgramList, CourseLevel } from "@/services/program.service"
import { db } from "@/lib/db"
import { OPEN_STATUSES, activeLearnerCounts } from "@/services/program-revision.service"

/** GET /api/instructor/programs — list programs belonging to the logged-in instructor */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession()
    if (!session || session.role !== "INSTRUCTOR") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = req.nextUrl
    const levelRaw    = searchParams.get("level")    ?? undefined
    const featuredRaw = searchParams.get("featured")

    // Narrow rows for the table — the editor fetches the full record (with
    // curriculum, FAQs, overview…) by id when it opens.
    const programs = await getProgramList({
      instructorId: session.sub,
      ...(levelRaw             && { level: levelRaw as CourseLevel }),
      ...(featuredRaw !== null && { featured: featuredRaw === "true" }),
    })

    // What the row menu needs to choose between Edit and Request edit.
    const ids = programs.map(p => p.id)
    const [activeBy, open] = await Promise.all([
      activeLearnerCounts(ids),
      ids.length ? db.programRevision.findMany({
        where:  { courseId: { in: ids }, status: { in: [...OPEN_STATUSES] } },
        select: { id: true, courseId: true, kind: true, status: true, decisionNote: true, submittedAt: true },
      }) : [],
    ])
    const openBy   = new Map(open.map(r => [r.courseId, r]))

    return NextResponse.json({
      programs: programs.map(p => ({
        ...p,
        activeLearners: activeBy.get(p.id) ?? 0,
        editRequest:    openBy.get(p.id) ?? null,
      })),
    })
  } catch (error) {
    console.error("[GET /api/instructor/programs]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/instructor/programs — disabled. Instructors don't create
 *  programmes for now: an admin creates one and assigns it to them for review.
 *  Refused here as well as hidden in the UI. */
export async function POST() {
  return NextResponse.json(
    { error: "Instructors can't create programmes. An administrator assigns programmes to you." },
    { status: 403 },
  )
}
