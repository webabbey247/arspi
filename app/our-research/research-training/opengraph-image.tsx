import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Research trainings at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Our Research",
    title:    "Research Trainings",
    subtitle: "Methods training for researchers, from paradigm and design to analysis and writing.",
  })
}
