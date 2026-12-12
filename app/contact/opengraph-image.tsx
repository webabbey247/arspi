import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Contact ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Contact Us",
    title:    "Talk to ARPS Institute",
    subtitle: "Reach our offices and teams across our global operations.",
  })
}
