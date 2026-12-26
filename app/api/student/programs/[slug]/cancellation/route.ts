import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession } from "@/lib/guard"
import { db } from "@/lib/db"
import { cancelEnrollment, getCancellationQuote } from "@/services/cancellation.service"

type Context = { params: Promise<{ slug: string }> }

async function courseIdOf(slug: string) {
  return (await db.course.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null
}

/** GET /api/student/programs/[slug]/cancellation?withdrawal=1
 *  What the learner would get back if they cancelled (or withdrew) now. */
export async function GET(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiSession()
    if (!guard.ok) return guard.response
    const courseId = await courseIdOf((await params).slug)
    if (!courseId) return NextResponse.json({ error: "Program not found." }, { status: 404 })
    const withdrawal = req.nextUrl.searchParams.get("withdrawal") === "1"
    const result = await getCancellationQuote(guard.session.sub, courseId, withdrawal)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[GET /api/student/programs/[slug]/cancellation]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

const cancelSchema = z.object({ withdrawal: z.boolean().default(false), confirm: z.literal(true) })

/** POST /api/student/programs/[slug]/cancellation  body { confirm: true, withdrawal? }
 *  Cancels now: access ends and any refund goes to the administrators' list. */
export async function POST(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiSession()
    if (!guard.ok) return guard.response
    const parsed = cancelSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: "Please confirm the cancellation." }, { status: 400 })
    const courseId = await courseIdOf((await params).slug)
    if (!courseId) return NextResponse.json({ error: "Program not found." }, { status: 404 })
    const result = await cancelEnrollment({
      enrollment: { userId: guard.session.sub, courseId },
      source: parsed.data.withdrawal ? "withdrawal" : "learner",
      byUserId: guard.session.sub,
    })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[POST /api/student/programs/[slug]/cancellation]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
