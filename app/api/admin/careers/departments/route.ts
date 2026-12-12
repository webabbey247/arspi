import { NextRequest, NextResponse } from "next/server"
import { getCareerDepartments, createCareerDepartment } from "@/services/career.service"
import { requireApiRole } from "@/lib/guard"

export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const departments = await getCareerDepartments()
    return NextResponse.json({ departments })
  } catch (error) {
    console.error("[GET /api/admin/careers/departments]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const { name } = await req.json()
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 })
    }
    const result = await createCareerDepartment(name.trim())
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 409 })
    }
    return NextResponse.json({ department: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/admin/careers/departments]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
