import { NextRequest, NextResponse } from "next/server"
import { createGlobalOffice, getGlobalOffices, OfficeRegion } from "@/services/global-office.service"
import { officeCreateSchema } from "@/lib/validators/global-office"
import { requireApiRole } from "@/lib/guard"

/** GET /api/global-offices — list (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { searchParams } = req.nextUrl
    const regionRaw = searchParams.get("region") ?? undefined

    const offices = await getGlobalOffices({
      ...(regionRaw && { region: regionRaw as OfficeRegion }),
    })

    return NextResponse.json({ offices })
  } catch (error) {
    console.error("[GET /api/global-offices]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/global-offices (admin only) */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const body   = await req.json()
    const parsed = officeCreateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const result = await createGlobalOffice(parsed.data)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 409 })
    }

    return NextResponse.json({ office: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/global-offices]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
