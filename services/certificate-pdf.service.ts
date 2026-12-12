import { createElement, type ReactElement } from "react"
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer"
import QRCode from "qrcode"
import { verifyPath } from "@/lib/certificate-ref"
import { absoluteUrl } from "@/lib/seo"
import { CertificatePDF } from "@/components/CertificatePDF"
import type { VerifiedCertificate } from "@/services/certificate-verification.service"

/** The certificate as PDF bytes, with a QR code pointing at its verify page. */
export async function renderCertificatePdf(cert: VerifiedCertificate): Promise<Buffer> {
  const verifyUrl = absoluteUrl(verifyPath(cert.number))
  const { modules } = QRCode.create(verifyUrl, { errorCorrectionLevel: "M" })
  const doc = createElement(CertificatePDF, { cert, verifyUrl, qr: { size: modules.size, data: modules.data } })
  return renderToBuffer(doc as unknown as ReactElement<DocumentProps>)
}
