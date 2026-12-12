import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Insights and research from ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Insights & Research",
    title:    "Ideas from our researchers and faculty",
    subtitle: "Articles, analysis and research notes on education, research and leadership.",
  })
}
