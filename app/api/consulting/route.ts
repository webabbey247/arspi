import { NextRequest, NextResponse } from "next/server"
import { ValidationError } from "yup"
import { consultationSchema } from "@/lib/validators/consulting"
import { saveConsultationRequest } from "@/services/consultation.service"
import { enforceRateLimit } from "@/lib/rate-limit"

/** POST /api/consulting — "Request a proposal" from the public Consulting page */
export async function POST(req: NextRequest) {
  try {
    const limited = enforceRateLimit(req, { name: "consulting", limit: 5, windowMs: 60 * 60_000 })
    if (limited) return limited

    let input
    try {
      input = await consultationSchema.validate(await req.json(), { abortEarly: true, stripUnknown: true })
    } catch (err) {
      const message = err instanceof ValidationError ? err.message : "Invalid input"
      return NextResponse.json({ error: message }, { status: 400 })
    }

    await saveConsultationRequest(input)
    return NextResponse.json(
      { message: "Thank you. Your request has reached our consulting team, and we will contact you within two working days." },
      { status: 201 },
    )
  } catch (error) {
    console.error("[POST /api/consulting]", error)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
