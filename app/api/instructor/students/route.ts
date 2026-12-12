import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getInstructorStudents } from "@/services/dashboard.service"

/** GET /api/instructor/students — see getInstructorStudents for what it returns. */
export async function GET() {
  try {
    const guard = await requireApiRole("INSTRUCTOR")
    if (!guard.ok) return guard.response
    return NextResponse.json(await getInstructorStudents(guard.session.sub))
  } catch (error) {
    console.error("[GET /api/instructor/students]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
