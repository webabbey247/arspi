import { ogCard, OG_SIZE } from "@/lib/og-card"
import { getCareerBySlug } from "@/services/career.service"

export const runtime = "nodejs"
export const alt = "Job opening at ARPS Institute"
export const size = OG_SIZE
export const contentType = "image/png"

/** The card LinkedIn, WhatsApp, X and others show when a job link is shared. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found  = await getCareerBySlug(slug)
  const career = found?.status === "PUBLISHED" ? found : null

  return ogCard({
    eyebrow:  "We're hiring",
    title:    career?.title ?? "Careers",
    subtitle: career ? [career.department, career.location].filter(Boolean).join("  |  ") : undefined,
    // A short cache, so an edited posting doesn't keep its old title.
    maxAgeSeconds: 300,
  })
}
