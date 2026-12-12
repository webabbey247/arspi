import { NextRequest, NextResponse } from "next/server"
import { ContactStatus, ContactSubject, getContactMessages } from "@/services/contact.service"
import { requireApiRole } from "@/lib/guard"

/** GET /api/admin/enquiries — list all contact enquiries (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { searchParams } = req.nextUrl
    const status = searchParams.get("status") as ContactStatus | null
    const subject = searchParams.get("subject") as ContactSubject | null
    const search = searchParams.get("search") ?? undefined

    const enquiries = await getContactMessages({
      status: status ?? undefined,
      subject: subject ?? undefined,
      search,
    })

    return NextResponse.json(
      enquiries.map((enquiry) => ({
        ...enquiry,
        createdAt: enquiry.createdAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error("[GET /api/admin/enquiries]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}