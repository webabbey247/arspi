import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Professional certificate programmes at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Professional Certificate Academy",
    title:    "Build expert skills. Earn a global certificate.",
    subtitle: "Short professional programmes that combine theory with applied learning across six discipline areas.",
  })
}
