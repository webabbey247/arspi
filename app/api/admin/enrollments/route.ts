import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { ENROLLMENT_STATUSES, type EnrollmentStatus } from "@/lib/enrollment-status"
import { listEnrollmentsForAdmin } from "@/services/enrollment-review.service"

/** GET /api/admin/enrollments?status=PENDING_REVIEW — enrollments, newest first (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const raw = req.nextUrl.searchParams.get("status")
    const status = ENROLLMENT_STATUSES.includes(raw as EnrollmentStatus) ? raw as EnrollmentStatus : undefined
    return NextResponse.json({ enrollments: await listEnrollmentsForAdmin(status) })
  } catch (error) {
    console.error("[GET /api/admin/enrollments]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
