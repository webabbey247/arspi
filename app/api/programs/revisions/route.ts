import { NextRequest, NextResponse } from "next/server"
import { requireApiRole } from "@/lib/guard"
import { listRevisions } from "@/services/program-revision.service"

/** GET /api/programs/revisions?status=SUBMITTED|open|APPROVED|REJECTED|all — admin list of edit requests. */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json(await listRevisions(req.nextUrl.searchParams.get("status") ?? undefined))
  } catch (error) {
    console.error("[GET /api/programs/revisions]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
