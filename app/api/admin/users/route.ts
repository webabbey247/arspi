import { NextRequest, NextResponse } from "next/server"
import { getUsers, Role, UserStatus } from "@/services/user.service"
import { requireApiRole } from "@/lib/guard"


/** GET /api/admin/users — list all users (admin only) */
export async function GET(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const { searchParams } = req.nextUrl
    // role=STAFF → admins and instructors together (the Staff & Roles page).
    const roleParam = searchParams.get("role")
    const role   = roleParam && roleParam !== "STAFF" ? roleParam as Role : null
    const status = searchParams.get("status") as UserStatus | null
    const search = searchParams.get("search") ?? undefined

    const users = await getUsers({
      role:   role   ?? undefined,
      ...(roleParam === "STAFF" && { roles: ["ADMIN", "INSTRUCTOR"] as Role[] }),
      status: status ?? undefined,
      search,
    })

    return NextResponse.json(
      users.map(u => ({ ...u, createdAt: u.createdAt.toISOString(), invitedAt: u.invitedAt?.toISOString() ?? null }))
    )
  } catch (error) {
    console.error("[GET /api/admin/users]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
