import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getSession } from "@/lib/session"

const NONE = { status: "none" } as const

/**
 * GET /api/workshop/check-registration?email=...&workshopId=...
 *
 * The registration state for the signed-in person's own email:
 *   { status: "none" }
 *   { status: "confirmed" }
 *   { status: "pending", invoiceId: string, paymentDate: string }
 *
 * Anyone else (signed out, or asking about another email) always gets "none",
 * so this can't be used to find out who registered for a workshop. A guest's
 * repeat free registration is absorbed by the register route instead.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const email      = searchParams.get("email")?.trim().toLowerCase()
  const workshopId = searchParams.get("workshopId")?.trim()

  if (!email || !workshopId) {
    return NextResponse.json({ error: "email and workshopId are required." }, { status: 400 })
  }

  const session = await getSession()
  if (!session || session.email.toLowerCase() !== email) return NextResponse.json(NONE)

  try {
    const registration = await db.workshopRegistration.findFirst({
      where:   { email: { equals: email, mode: "insensitive" }, workshopId },
      select:  { id: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    })

    if (!registration) return NextResponse.json(NONE)
    if (registration.status === "CONFIRMED") return NextResponse.json({ status: "confirmed" })

    // PENDING (or any other non-confirmed state)
    return NextResponse.json({
      status:      "pending",
      // A short reference for the visitor — not the internal record id.
      invoiceId:   registration.id.slice(-8).toUpperCase(),
      paymentDate: registration.createdAt.toISOString(),
    })
  } catch (error) {
    console.error("[GET /api/workshop/check-registration]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
