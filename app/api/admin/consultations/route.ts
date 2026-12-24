import { NextResponse } from "next/server"
import { getConsultationRequests } from "@/services/consultation.service"
import { requireApiRole } from "@/lib/guard"

/** GET /api/admin/consultations — every proposal request, newest first (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const rows = await getConsultationRequests()
    return NextResponse.json({ consultations: rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })) })
  } catch (error) {
    console.error("[GET /api/admin/consultations]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
