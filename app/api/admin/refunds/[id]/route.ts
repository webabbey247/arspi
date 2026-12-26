import { NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { sendRefund } from "@/services/refund.service"

type Context = { params: Promise<{ id: string }> }

/** POST /api/admin/refunds/[id] — send this refund through Stripe now (admin only) */
export async function POST(_req: Request, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { id } = await params
    const result = await sendRefund(id, guard.session.sub)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 502 })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[POST /api/admin/refunds/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
