import { ImageResponse } from "next/og"
import { getCareerBySlug } from "@/services/career.service"

export const runtime = "nodejs"
export const alt = "Job opening at ARPS Institute"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

/** The card LinkedIn, WhatsApp, X and others show when a job link is shared.
 *  Satori needs an explicit `display: flex` on any element with several children. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found  = await getCareerBySlug(slug)
  const career = found?.status === "PUBLISHED" ? found : null

  const title = career?.title ?? "Careers"
  const meta  = career ? [career.department, career.location].filter(Boolean).join("  |  ") : ""

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", background: "#071639", padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 64, height: 64, borderRadius: "50%", border: "3px solid #3D9BE0", color: "#ffffff",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34,
            }}
          >
            A
          </div>
          <div style={{ display: "flex", color: "#ffffff", fontSize: 34 }}>ARPS Institute</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", color: "#7CC0F2", fontSize: 28 }}>We&apos;re hiring</div>
          <div
            style={{
              display: "block", lineClamp: 3, color: "#ffffff", lineHeight: 1.12, letterSpacing: -1.5,
              fontSize: title.length > 60 ? 54 : title.length > 32 ? 66 : 80,
            }}
          >
            {title}
          </div>
          <div style={{ display: "block", lineClamp: 1, color: "#C6D6E6", fontSize: 30 }}>{meta}</div>
        </div>

        <div style={{ display: "flex", height: 8, width: 180, background: "#0474C4" }} />
      </div>
    ),
    // The default is a one-year immutable cache, which would keep showing the
    // old title after a posting is edited.
    { ...size, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  )
}
