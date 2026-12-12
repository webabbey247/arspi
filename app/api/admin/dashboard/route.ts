import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getAdminDashboard } from "@/services/dashboard.service"

/** GET /api/admin/dashboard — see getAdminDashboard for what it returns. */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json(await getAdminDashboard())
  } catch (error) {
    console.error("[GET /api/admin/dashboard]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
