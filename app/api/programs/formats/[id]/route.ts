import { NextRequest, NextResponse } from "next/server"
import { updateProgramFormat, deleteProgramFormat } from "@/services/program-lookup.service"
import { requireApiRole } from "@/lib/guard"

type Context = { params: Promise<{ id: string }> }

/** PUT /api/programs/formats/[id] — update a format (admin only) */
export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id }   = await params
    const { name } = await req.json()
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 })
    }

    const result = await updateProgramFormat(id, name.trim())
    if (!result.success) {
      const status = result.error === "Format not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({ format: result.data })
  } catch (error) {
    console.error("[PUT /api/programs/formats/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** DELETE /api/programs/formats/[id] — delete a format (admin only) */
export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { id } = await params
    const result = await deleteProgramFormat(id)
    if (!result.success) {
      const status = result.error === "Format not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("[DELETE /api/programs/formats/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
