import { ogCard, OG_SIZE } from "@/lib/og-card"

export const runtime = "nodejs"
export const alt = "Workshops, seminars and webinars at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return ogCard({
    eyebrow:  "Workshops & Events",
    title:    "Workshops, seminars and webinars",
    subtitle: "Live, practical sessions with researchers and practitioners, with a certificate of participation for attendees.",
  })
}
