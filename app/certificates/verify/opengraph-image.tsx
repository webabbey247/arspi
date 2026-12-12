import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Verify an ARPS Institute certificate"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Certificate verification",
    title:    "Verify an ARPS Institute certificate",
    subtitle: "Enter the certificate number to confirm it is genuine.",
  })
}
