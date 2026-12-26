import { NextRequest, NextResponse } from "next/server"
import { profileInfoSchema, signupConsentSchema } from "@/lib/validators/onboarding"
import { updateProfile } from "@/services/profile.service"
import { canOnboard } from "@/lib/onboarding-auth"
import { hasSignupConsent, recordSignupConsent } from "@/services/consent.service"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    const result = profileInfoSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json({ error: result.error.issues[0].message }, { status: 400 })
    }

    // The body's userId is only trusted if this caller registered that
    // account (onboarding cookie) or is signed in as it.
    if (!(await canOnboard(req, result.data.userId))) {
      return NextResponse.json({ error: "Your registration session has expired. Please sign in to continue." }, { status: 403 })
    }

    // Social sign-in creates the account without step 1, so its tick boxes
    // are answered here. Nobody gets past this step without them.
    const { consent, ...profile } = result.data
    if (!(await hasSignupConsent(profile.userId))) {
      const answers = signupConsentSchema.safeParse(consent ?? {})
      if (!answers.success) return NextResponse.json({ error: answers.error.issues[0].message }, { status: 400 })
      await recordSignupConsent(profile.userId, answers.data)
    }

    await updateProfile(profile)
    return NextResponse.json({ message: "Profile updated" })
  } catch (error) {
    console.error("[POST /api/profile-information]", error)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
