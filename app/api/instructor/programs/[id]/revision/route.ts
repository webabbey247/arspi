import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { db } from "@/lib/db"
import { instructorProgramSchema } from "@/lib/program-edit"
import {
  getEditState, startRevision, saveRevision, submitRevision, withdrawRevision,
} from "@/services/program-revision.service"

type Context = { params: Promise<{ id: string }> }

/** The assigned instructor of this programme, or a response to return. */
async function owned(id: string) {
  const guard = await requireApiRole("INSTRUCTOR")
  if (!guard.ok) return { ok: false as const, response: guard.response }
  const course = await db.course.findUnique({ where: { id }, select: { id: true, instructorId: true } })
  if (!course) return { ok: false as const, response: NextResponse.json({ error: "Program not found." }, { status: 404 }) }
  if (course.instructorId !== guard.session.sub) {
    return { ok: false as const, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
  }
  return { ok: true as const, courseId: course.id, userId: guard.session.sub }
}

const reply = (r: { ok: false; status: number; error: string; problems?: string[] }) =>
  NextResponse.json({ error: r.error, problems: r.problems ?? [] }, { status: r.status })

/** GET — how this programme can be edited, and any open request. */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const o = await owned((await params).id)
    if (!o.ok) return o.response
    return NextResponse.json(await getEditState(o.courseId))
  } catch (error) {
    console.error("[GET instructor revision]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

const startSchema = z.object({ kind: z.enum(["MINOR", "MAJOR", "FULL"]), note: z.string().max(2000).optional() })

/** POST — start an edit request (or return the open one). */
export async function POST(req: NextRequest, { params }: Context) {
  try {
    const o = await owned((await params).id)
    if (!o.ok) return o.response
    const parsed = startSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: "Choose a type of edit." }, { status: 400 })
    const r = await startRevision(o.courseId, o.userId, parsed.data.kind, parsed.data.note)
    if (!r.ok) return reply(r)
    return NextResponse.json({ revision: r.revision, existing: r.existing })
  } catch (error) {
    console.error("[POST instructor revision]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT — save the pending copy. Body: { revisionId, content }. */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const o = await owned((await params).id)
    if (!o.ok) return o.response
    const body = await req.json().catch(() => ({}))
    const parsed = instructorProgramSchema.safeParse(body?.content)
    if (typeof body?.revisionId !== "string" || !parsed.success) {
      return NextResponse.json({ error: parsed.error?.issues[0]?.message ?? "Invalid input." }, { status: 400 })
    }
    const r = await saveRevision(o.courseId, body.revisionId, parsed.data)
    if (!r.ok) return reply(r)
    return NextResponse.json({ revision: r.revision })
  } catch (error) {
    console.error("[PUT instructor revision]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

const actionSchema = z.object({
  revisionId: z.string().min(1),
  action:     z.enum(["submit", "withdraw", "discard"]),
  note:       z.string().max(2000).optional(),
})

/** PATCH — submit for review, withdraw back to draft, or discard. */
export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const o = await owned((await params).id)
    if (!o.ok) return o.response
    const parsed = actionSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 })
    const { revisionId, action, note } = parsed.data
    const r = action === "submit"
      ? await submitRevision(o.courseId, revisionId, note)
      : await withdrawRevision(o.courseId, revisionId, action === "discard")
    if (!r.ok) return reply(r)
    return NextResponse.json({ revision: r.revision })
  } catch (error) {
    console.error("[PATCH instructor revision]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
