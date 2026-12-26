import { NextResponse } from "next/server"
import { getSession } from "@/lib/session"
import { isStaffRole, STAFF_ENROLMENT_MESSAGE } from "@/lib/enrolment"
import { startProgramCheckout } from "@/services/checkout.service"
import { enrollmentRequestSchema } from "@/lib/validators/enrollment"
import { visitorCountry } from "@/lib/blocked-countries"

type Context = { params: Promise<{ id: string }> }

/** POST /api/programs/[id]/checkout  body { confirmEntry: true, evidence? }
 *  Refused (400) unless the learner confirms the entry requirements.
 *  Free programme → enrols now, returns { enrolled: true }.
 *  Paid programme → returns { url }, the hosted Stripe checkout page. */
export async function POST(req: Request, { params }: Context) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Sign in to enroll in this program." }, { status: 401 })
    }
    // Staff don't enrol: an enrolment counts in completion rates, revenue
    // and certificates.
    if (isStaffRole(session.role)) {
      return NextResponse.json({ error: STAFF_ENROLMENT_MESSAGE }, { status: 403 })
    }

    const parsed = enrollmentRequestSchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, { status: 400 })
    }

    const { id } = await params
    const result = await startProgramCheckout(
      { id: session.sub, email: session.email, country: visitorCountry(req.headers) },
      id,
      parsed.data,
    )
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result.data)
  } catch (error) {
    console.error("[POST /api/programs/[id]/checkout]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
