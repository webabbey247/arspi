import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "About ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "About Us",
    title:    "Institute for Advanced Research and Professional Studies",
    subtitle: "Advancing professional expertise, research and leadership worldwide.",
  })
}
