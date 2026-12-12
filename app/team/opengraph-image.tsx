import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "The ARPS Institute team"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Our Team",
    title:    "The people behind ARPS Institute",
    subtitle: "Researchers, educators and professionals working together.",
  })
}
