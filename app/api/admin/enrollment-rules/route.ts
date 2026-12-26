import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { enrollmentRulesSchema } from "@/lib/validators/enrollment-rules"
import { getEnrollmentRules, updateEnrollmentRules } from "@/services/enrollment-rules.service"

/** GET /api/admin/enrollment-rules — refund, withdrawal and inactivity rules (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json({ rules: await getEnrollmentRules() })
  } catch (error) {
    console.error("[GET /api/admin/enrollment-rules]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/admin/enrollment-rules — save them (admin only) */
export async function PUT(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = enrollmentRulesSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    return NextResponse.json({ rules: await updateEnrollmentRules(parsed.data) })
  } catch (error) {
    console.error("[PUT /api/admin/enrollment-rules]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
