import { NextResponse } from "next/server"
import { getPublicGlobalOffices } from "@/lib/public-data"

/** GET /api/global-offices/public — public list (active only) */
export async function GET() {
  try {
    return NextResponse.json({ offices: await getPublicGlobalOffices() })
  } catch (error) {
    console.error("[GET /api/global-offices/public]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
