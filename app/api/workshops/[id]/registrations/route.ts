import { NextRequest, NextResponse } from "next/server"
import { getWorkshopRegistrations } from "@/services/workshop.service"
import { requireApiRole } from "@/lib/guard"

type Context = { params: Promise<{ id: string }> }

/** GET /api/workshops/[id]/registrations — list registrations for a workshop (admin only) */
export async function GET(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }      = await params
    const registrations = await getWorkshopRegistrations(id)

    return NextResponse.json({
      registrations: registrations.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error("[GET /api/workshops/[id]/registrations]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
