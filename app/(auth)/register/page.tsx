import RegisterClient from "./RegisterClient"
import { getPublicProgramsPayload } from "@/lib/public-data"
import { hasSignupConsent } from "@/services/consent.service"

/**
 * Server wrapper so the sign-up copy can quote the live programme count
 * (from the same cached catalogue the Programmes page uses). It also reads
 * the resume parameters (`?step=2|3&uid=…`, sent by the login flow for an
 * unfinished registration) and hands them down.
 */
export default async function RegisterPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null)

  const programCount = await getPublicProgramsPayload({})
    .then(all => all.length)
    .catch((err: unknown) => {
      console.error("[register] program count", err)
      return null // falls back to the default label
    })

  // Social sign-in lands on step 2 without having seen step 1's tick boxes.
  const resumeUid    = one(params.uid)
  const needsConsent = resumeUid ? !(await hasSignupConsent(resumeUid).catch(() => false)) : false

  return (
    <RegisterClient
      resumeStep={one(params.step)}
      resumeUid={resumeUid}
      programCount={programCount}
      needsConsent={needsConsent}
    />
  )
}
