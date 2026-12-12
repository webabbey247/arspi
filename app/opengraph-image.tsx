import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "ARPS Institute — Professional Education, Research & Leadership"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "ARPS Institute",
    title:    "Professional Education, Research & Leadership",
    subtitle: "Certification programmes, research training and institutional consulting for scholars and practitioners worldwide.",
  })
}
