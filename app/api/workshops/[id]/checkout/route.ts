import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getSession } from "@/lib/session"
import { isStaffRole, STAFF_REGISTRATION_MESSAGE } from "@/lib/enrolment"
import { startWorkshopCheckout } from "@/services/checkout.service"

const bodySchema = z.object({
  firstName:    z.string().min(1, "First name is required"),
  lastName:     z.string().min(1, "Last name is required"),
  email:        z.string().email("Invalid email address"),
  organisation: z.string().optional(),
})

type Context = { params: Promise<{ id: string }> }

/** POST /api/workshops/[id]/checkout — Stripe Checkout for a paid workshop.
 *  Returns { url }, the hosted checkout page. */
export async function POST(req: NextRequest, { params }: Context) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Sign in to register for this workshop." }, { status: 401 })
    }
    if (isStaffRole(session.role)) {
      return NextResponse.json({ error: STAFF_REGISTRATION_MESSAGE }, { status: 403 })
    }

    const parsed = bodySchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }

    const { id } = await params
    const result = await startWorkshopCheckout(id, parsed.data)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result.data)
  } catch (error) {
    console.error("[POST /api/workshops/[id]/checkout]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
