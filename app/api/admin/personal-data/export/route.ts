import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { personalDataEmailSchema } from "@/lib/personal-data"
import { exportPersonalData } from "@/services/personal-data.service"

/** GET /api/admin/personal-data/export?email= — one JSON file of everything held (admin only).
 *  Each export is logged. */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = personalDataEmailSchema.safeParse({ email: req.nextUrl.searchParams.get("email") ?? "" })
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 })
    const data = await exportPersonalData(parsed.data.email, guard.session.sub)
    const name = `personal-data-${new Date().toISOString().slice(0, 10)}.json`
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("[GET /api/admin/personal-data/export]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
