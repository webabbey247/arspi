import { NextRequest, NextResponse } from "next/server"
import { updateCareerDepartment, deleteCareerDepartment } from "@/services/career.service"
import { requireApiRole } from "@/lib/guard"

type Context = { params: Promise<{ id: string }> }

export async function PUT(req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { id }   = await params
    const { name } = await req.json()
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 })
    }
    const result = await updateCareerDepartment(id, name.trim())
    if (!result.success) {
      const status = result.error === "Department not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }
    return NextResponse.json({ department: result.data })
  } catch (error) {
    console.error("[PUT /api/admin/careers/departments/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { id } = await params
    const result = await deleteCareerDepartment(id)
    if (!result.success) {
      const status = result.error === "Department not found." ? 404 : 409
      return NextResponse.json({ error: result.error }, { status })
    }
    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error("[DELETE /api/admin/careers/departments/[id]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
