import { NextRequest, NextResponse } from "next/server"
import { enforceRateLimit } from "@/lib/rate-limit"
import { findVerifiedCertificate } from "@/services/certificate-verification.service"
import { renderCertificatePdf } from "@/services/certificate-pdf.service"

type Context = { params: Promise<{ token: string }> }

/** GET /api/certificates/verify/[token]/download — the certificate PDF, for a
 *  programme or a workshop. Public, like the verify page. */
export async function GET(req: NextRequest, { params }: Context) {
  // Building a PDF is the costliest public call, so it gets a tighter limit.
  const limited = enforceRateLimit(req, { name: "certificate-download", limit: 10, windowMs: 60_000 })
  if (limited) return limited

  try {
    const { token } = await params
    const cert = await findVerifiedCertificate(token)
    if (!cert) return NextResponse.json({ error: "Certificate not found." }, { status: 404 })

    const pdf = await renderCertificatePdf(cert)
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type":        "application/pdf",
        "Content-Disposition": `attachment; filename="${cert.number}.pdf"`,
        "Cache-Control":       "no-store",
      },
    })
  } catch (error) {
    console.error("[GET /api/certificates/verify/[token]/download]", error)
    return NextResponse.json({ error: "Failed to generate certificate." }, { status: 500 })
  }
}
