import { NextResponse } from "next/server"
import { unstable_cache } from "next/cache"
import { getPublicTeamData } from "@/services/team.service"
import { PUBLIC_REVALIDATE_SECONDS, TEAM_PUBLIC_TAG } from "@/lib/public-cache"

/** Cached under TEAM_PUBLIC_TAG, cleared on any team member or category write. */
const getCachedTeam = unstable_cache(() => getPublicTeamData(), ["team-public-v2"], {
  tags: [TEAM_PUBLIC_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS,
})

/** GET /api/team/public — every category with its members, in page order */
export async function GET() {
  try {
    return NextResponse.json({ categories: await getCachedTeam() })
  } catch (error) {
    console.error("[GET /api/team/public]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
