import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Consulting at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Consulting",
    title:    "Evidence your organisation can act on",
    subtitle: "Research, evaluation, data and strategy for universities, NGOs, government and business.",
  })
}
