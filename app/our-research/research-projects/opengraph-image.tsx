import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Research projects at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Projects",
    title:    "Research Projects",
    subtitle: "Applied research with organizations across divisions, departments and sectors.",
  })
}
