import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { POLICY_PAGES } from "@/lib/policies"
import { getPolicies, updatePolicy } from "@/services/policy.service"

const slugs = POLICY_PAGES.map(p => p.slug) as [string, ...string[]]
const saveSchema = z.object({
  slug: z.enum(slugs),
  body: z.string().max(200_000, "That policy is too long."),
})

/** GET /api/admin/policies — every policy page's text and version (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json({ policies: await getPolicies() })
  } catch (error) {
    console.error("[GET /api/admin/policies]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/admin/policies — save one policy; its version goes up if the text changed (admin only) */
export async function PUT(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    const parsed = saveSchema.safeParse(await req.json())
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    return NextResponse.json({ policy: await updatePolicy(parsed.data.slug as (typeof POLICY_PAGES)[number]["slug"], parsed.data.body) })
  } catch (error) {
    console.error("[PUT /api/admin/policies]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
