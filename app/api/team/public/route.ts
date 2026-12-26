import { NextResponse } from "next/server"
import { getPublicTeam } from "@/lib/public-data"

/** GET /api/team/public — every category with its members, in page order */
export async function GET() {
  try {
    return NextResponse.json({ categories: await getPublicTeam() })
  } catch (error) {
    console.error("[GET /api/team/public]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
