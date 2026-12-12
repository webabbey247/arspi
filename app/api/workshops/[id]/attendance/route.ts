import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { setAttendance } from "@/services/workshop-certificate.service"

type Context = { params: Promise<{ id: string }> }

const bodySchema = z.object({
  registrationIds: z.array(z.string().min(1)).min(1).max(1000),
  attended:        z.boolean(),
})

/** PATCH /api/workshops/[id]/attendance — mark registrants as attended (issues
 *  and emails their certificate) or not attended (withdraws it). Admin only. */
export async function PATCH(req: NextRequest, { params }: Context) {
  const guard = await requireApiRole("ADMIN")
  if (!guard.ok) return guard.response

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 })

  try {
    const { id } = await params
    const result = await setAttendance({ workshopId: id, ...parsed.data, markedById: guard.session.sub })
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (error) {
    console.error("[PATCH /api/workshops/[id]/attendance]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
