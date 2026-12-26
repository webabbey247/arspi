import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { listRefunds } from "@/services/refund.service"

/** GET /api/admin/refunds — refunds owed and sent (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json({ refunds: await listRefunds() })
  } catch (error) {
    console.error("[GET /api/admin/refunds]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
