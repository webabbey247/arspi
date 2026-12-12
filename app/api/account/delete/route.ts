import { NextResponse } from "next/server"
import { clearSession } from "@/lib/session"
import { disableOwnAccount } from "@/services/profile.service"
import { requireApiSession } from "@/lib/guard"

export async function POST() {
  try {
    const guard = await requireApiSession()
    if (!guard.ok) return guard.response
    const session = guard.session

    const result = await disableOwnAccount(session.sub)
    if (!result.success) {
      const status = result.error === "User not found." ? 404 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    await clearSession()

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[POST /api/account/delete]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
