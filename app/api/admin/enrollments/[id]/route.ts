import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { DECLINE_NOTE_REQUIRED, declineFields, declineNeedsNote, emailCancellationSchema } from "@/lib/enrollment-decisions"
import { approveEnrollment, declineEnrollment } from "@/services/enrollment-review.service"
import { cancelEnrollment } from "@/services/cancellation.service"

type Context = { params: Promise<{ id: string }> }

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  declineFields.extend({ action: z.literal("decline") }),
  emailCancellationSchema.extend({ action: z.literal("cancel_email") }),
]).refine(b => b.action !== "decline" || declineNeedsNote(b), { message: DECLINE_NOTE_REQUIRED, path: ["note"] })

/** PATCH /api/admin/enrollments/[id] — approve, decline (with a reason), or
 *  enter a cancellation received by email (admin only). */
export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = actionSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })

    const { id } = await params
    const adminId = guard.session.sub
    const body = parsed.data
    const result =
      body.action === "approve" ? await approveEnrollment(id, adminId)
      : body.action === "decline" ? await declineEnrollment(id, adminId, { reason: body.reason, note: body.note })
      : await cancelEnrollment({
          enrollment: { id }, source: "email", byUserId: adminId,
          // The day it was received, at noon UTC so no time zone moves the date.
          receivedAt: new Date(`${body.receivedOn}T12:00:00Z`),
        })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[PATCH /api/admin/enrollments/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
