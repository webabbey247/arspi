import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getCurrentSessionId } from "@/lib/session"
import { changeOwnPassword } from "@/services/profile.service"
import { revokeOtherSessions } from "@/services/session.service"
import { newPasswordSchema } from "@/lib/validators/password"
import { requireApiSession } from "@/lib/guard"

const schema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword:     newPasswordSchema,
})

export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiSession()
    if (!guard.ok) return guard.response
    const session = guard.session

    const body   = await req.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      )
    }

    const result = await changeOwnPassword(
      session.sub,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    )
    if (!result.success) {
      const status = result.error === "User not found." ? 404 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    // A changed password should end every other signed-in device — otherwise
    // a stolen session survives the very change meant to lock it out.
    await revokeOtherSessions(session.sub, await getCurrentSessionId())
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[POST /api/account/password]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
