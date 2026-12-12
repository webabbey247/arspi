import { readFile } from "node:fs/promises"
import path from "node:path"
import { ImageResponse } from "next/og"
import { SITE_URL } from "@/lib/seo"

/** Shared social-preview card (1200×630) for every opengraph-image route.
 *  Satori needs `display: flex` on any element with more than one child. */

export const OG_SIZE = { width: 1200, height: 630 }

const SITE_HOST = new URL(SITE_URL).host.replace(/^www\./, "")

let logoCache: Promise<string> | null = null
function whiteLogo(): Promise<string> {
  logoCache ??= readFile(path.join(process.cwd(), "public/brand/arps-logo-white.png"))
    .then(buf => `data:image/png;base64,${buf.toString("base64")}`)
  return logoCache
}

type Card = {
  /** Small caps line above the title. */
  eyebrow:   string
  title:     string
  subtitle?: string
  /** Bottom-left line, e.g. a certificate number. */
  footnote?: string
  /** For cards built from data that changes; static cards keep the default. */
  maxAgeSeconds?: number
}

export async function ogCard({ eyebrow, title, subtitle, footnote, maxAgeSeconds }: Card) {
  const logo = await whiteLogo()
  const titleSize = title.length > 70 ? 52 : title.length > 40 ? 62 : 74

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          justifyContent: "space-between", padding: "64px 80px",
          background: "linear-gradient(135deg, #061A36 0%, #06457F 65%, #0474C4 100%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders plain <img> only */}
        <img src={logo} alt="" width={340} height={77} />

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", color: "#8CCBF5", fontSize: 24, letterSpacing: 5, textTransform: "uppercase" }}>
            {eyebrow}
          </div>
          <div style={{ display: "block", lineClamp: 3, color: "#ffffff", fontSize: titleSize, lineHeight: 1.1, letterSpacing: -1.2 }}>
            {title}
          </div>
          {subtitle && (
            <div style={{ display: "block", lineClamp: 2, color: "#C6DDF0", fontSize: 28, lineHeight: 1.4, maxWidth: 940 }}>
              {subtitle}
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", height: 8, width: 180, background: "#8CCBF5" }} />
          <div style={{ display: "flex", color: "#C6DDF0", fontSize: 24 }}>{footnote ?? SITE_HOST}</div>
        </div>
      </div>
    ),
    maxAgeSeconds
      ? { ...OG_SIZE, headers: { "Cache-Control": `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds}` } }
      : OG_SIZE,
  )
}
