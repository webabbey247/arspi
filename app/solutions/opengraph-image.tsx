import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Solutions from ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Solutions",
    title:    "Software and consulting for institutions",
    subtitle: "Tools and services that help institutions run research and learning well.",
  })
}
