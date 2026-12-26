import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { correctionSchema, personalDataEmailSchema } from "@/lib/personal-data"
import { correctPersonalData, findPersonalData } from "@/services/personal-data.service"

const bad = (message?: string) => NextResponse.json({ error: message ?? "Invalid input" }, { status: 400 })

/** GET /api/admin/personal-data?email= — everything held about one person (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = personalDataEmailSchema.safeParse({ email: req.nextUrl.searchParams.get("email") ?? "" })
    if (!parsed.success) return bad(parsed.error.issues[0]?.message)
    return NextResponse.json({ data: await findPersonalData(parsed.data.email) })
  } catch (error) {
    console.error("[GET /api/admin/personal-data]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PATCH /api/admin/personal-data — correct a name, phone or email everywhere (admin only) */
export async function PATCH(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = correctionSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return bad(parsed.error.issues[0]?.message)
    const { email, ...correction } = parsed.data
    const result = await correctPersonalData(email, correction, guard.session.sub)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[PATCH /api/admin/personal-data]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
