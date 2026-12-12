import { ogCard, OG_SIZE } from "@/lib/og-card"
import { fmtCertificateDate } from "@/lib/certificate-ref"
import { findVerifiedCertificate } from "@/services/certificate-verification.service"

export const runtime = "nodejs"
export const alt = "ARPS Institute certificate"
export const size = OG_SIZE
export const contentType = "image/png"

/** The card LinkedIn, X and Slack show when a certificate link is shared. */
export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const cert = await findVerifiedCertificate(token)
  if (!cert) return ogCard({ eyebrow: "Certificate verification", title: "Certificate not found" })

  return ogCard({
    eyebrow:  `Verified · ${cert.kind === "workshop" ? "Certificate of Participation" : "Professional Certificate"}`,
    title:    cert.recipientName,
    subtitle: cert.title,
    footnote: `${cert.number} · Issued ${fmtCertificateDate(cert.issuedAt)}`,
  })
}
