import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "ARPS Institute support"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Support",
    title:    "How can we help?",
    subtitle: "Answers and help for learners, instructors and partners.",
  })
}
