import { NextRequest, NextResponse } from "next/server"
import { enforceRateLimit } from "@/lib/rate-limit"
import { VERIFY_RATE_LIMIT } from "@/lib/certificate-ref"
import { findVerifiedCertificate } from "@/services/certificate-verification.service"

type Context = { params: Promise<{ token: string }> }

/** GET /api/certificates/verify/[token] — public certificate check (no auth).
 *  Accepts a certificate number or an older link code. Rate limited. */
export async function GET(req: NextRequest, { params }: Context) {
  const limited = enforceRateLimit(req, VERIFY_RATE_LIMIT)
  if (limited) return limited

  try {
    const { token } = await params
    const cert = await findVerifiedCertificate(token)
    if (!cert) {
      return NextResponse.json({ valid: false, error: "Certificate not found." }, { status: 404 })
    }

    return NextResponse.json({
      valid: true,
      certificate: {
        ...cert,
        issuedAt:  cert.issuedAt.toISOString(),
        expiresAt: cert.expiresAt?.toISOString() ?? null,
      },
    })
  } catch (error) {
    console.error("[GET /api/certificates/verify/[token]]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
