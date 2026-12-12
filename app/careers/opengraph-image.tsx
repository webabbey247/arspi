import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Careers at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Careers",
    title:    "Work with ARPS Institute",
    subtitle: "Open roles for researchers, educators and professionals.",
  })
}
