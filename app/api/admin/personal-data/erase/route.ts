import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { eraseSchema } from "@/lib/personal-data"
import { erasePersonalData } from "@/services/personal-data.service"

/** POST /api/admin/personal-data/erase  body { email, confirmEmail }
 *  Deletes what needn't be kept and anonymizes the rest (admin only). */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = eraseSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 })
    const result = await erasePersonalData(parsed.data.email, guard.session.sub)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[POST /api/admin/personal-data/erase]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
