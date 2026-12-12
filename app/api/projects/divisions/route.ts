import { NextRequest, NextResponse } from "next/server"
import { getProjectDivisions, createProjectDivision } from "@/services/project.service"
import { requireApiRole } from "@/lib/guard"

export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const divisions = await getProjectDivisions()
    return NextResponse.json({ divisions })
  } catch (error) {
    console.error("[GET /api/projects/divisions]", error)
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
    const result = await createProjectDivision(name.trim())
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 409 })
    return NextResponse.json({ division: result.data }, { status: 201 })
  } catch (error) {
    console.error("[POST /api/projects/divisions]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
