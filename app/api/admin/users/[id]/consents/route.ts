import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { getConsentRecords } from "@/services/consent.service"

type Context = { params: Promise<{ id: string }> }

/** GET /api/admin/users/[id]/consents — everything this person agreed to, newest first (admin only) */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { id } = await params
    return NextResponse.json({ consents: await getConsentRecords(id) })
  } catch (error) {
    console.error("[GET /api/admin/users/[id]/consents]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
