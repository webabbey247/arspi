import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { approveRevision, decideRevision, getRevisionForReview } from "@/services/program-revision.service"

type Context = { params: Promise<{ revisionId: string }> }

/** GET — the request with the live content, for the comparison screen. */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const data = await getRevisionForReview((await params).revisionId)
    if (!data) return NextResponse.json({ error: "Edit request not found." }, { status: 404 })
    return NextResponse.json({ revision: data })
  } catch (error) {
    console.error("[GET /api/programs/revisions/[revisionId]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

const schema = z.object({
  action:       z.enum(["approve", "changes", "reject"]),
  note:         z.string().max(2000).optional(),
  confirmStale: z.boolean().optional(),
})

/** PATCH — approve (goes live), request changes, or reject. */
export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { revisionId } = await params
    const parsed = schema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 })
    const { action, note, confirmStale } = parsed.data
    const r = action === "approve"
      ? await approveRevision(revisionId, guard.session.sub, { confirmStale, note })
      : await decideRevision(revisionId, guard.session.sub, action, note ?? "")
    if (!r.ok) {
      return NextResponse.json(
        { error: r.error, problems: r.problems ?? [], stale: "stale" in r ? r.stale : false },
        { status: r.status },
      )
    }
    return NextResponse.json(r)
  } catch (error) {
    console.error("[PATCH /api/programs/revisions/[revisionId]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
