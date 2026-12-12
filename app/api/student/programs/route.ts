import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getStudentPrograms } from "@/services/dashboard.service"

/** GET /api/student/programs — see getStudentPrograms for what it returns. */
export async function GET() {
  try {
    const guard = await requireApiRole("USER")
    if (!guard.ok) return guard.response
    return NextResponse.json(await getStudentPrograms(guard.session))
  } catch (error) {
    console.error("[GET /api/student/programs]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
