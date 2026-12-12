import { cache } from "react"
import Link from "next/link"
import { headers } from "next/headers"
import type { Metadata } from "next"
import { CheckCircle2, Download, SearchX, Timer } from "lucide-react"
import { checkRateLimit } from "@/lib/rate-limit"
import { VERIFY_RATE_LIMIT, fmtCertificateDate as fmtDate, verifyPath, VERIFY_HOME } from "@/lib/certificate-ref"
import { SITE_NAME, SITE_URL, absoluteUrl, organizationJsonLd } from "@/lib/seo"
import { findVerifiedCertificate, type VerifiedCertificate } from "@/services/certificate-verification.service"
import JsonLd from "@/components/seo/JsonLd"
import VerifyForm from "../VerifyForm"

type Props = { params: Promise<{ token: string }> }

/** generateMetadata and the page share one lookup per request. */
const lookup = cache(findVerifiedCertificate)

const KIND_LABEL = {
  programme: "Professional Certificate",
  workshop:  "Certificate of Participation",
} as const

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params
  const cert = await lookup(token)
  // A named person's record: link previews yes (robots.txt lets preview
  // bots in), search engines no.
  const robots = { index: false, follow: false }
  if (!cert) return { title: `Certificate not found · ${SITE_NAME}`, robots }

  const title = `${cert.recipientName} — ${cert.title}`
  const description =
    `${KIND_LABEL[cert.kind]} ${cert.number}, issued by ${SITE_NAME} on ${fmtDate(cert.issuedAt)}.`
  const url = absoluteUrl(verifyPath(cert.number))

  return {
    title: `${title} · ${SITE_NAME}`,
    description,
    robots,
    alternates: { canonical: url },
    // The image comes from opengraph-image.tsx alongside this file.
    openGraph: { type: "article", url, title, description, siteName: SITE_NAME, publishedTime: cert.issuedAt.toISOString() },
    twitter:   { card: "summary_large_image", title, description },
  }
}

export default async function VerifyCertificatePage({ params }: Props) {
  const { token } = await params

  const limit = checkRateLimit(await headers(), VERIFY_RATE_LIMIT)
  if (!limit.allowed) return <TooManyChecks retryAfter={limit.retryAfter} />

  const cert = await lookup(token)
  return cert ? <Verified cert={cert} /> : <NotFound typed={token} />
}

// ── States ────────────────────────────────────────────────────────────────────

function Verified({ cert }: { cert: VerifiedCertificate }) {
  const credentialJsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalCredential",
    name: cert.title,
    description: `${KIND_LABEL[cert.kind]} awarded to ${cert.recipientName} for ${cert.title}.`,
    url: absoluteUrl(verifyPath(cert.number)),
    identifier: cert.number,
    dateCreated: cert.issuedAt.toISOString(),
    ...(cert.expiresAt ? { expires: cert.expiresAt.toISOString() } : {}),
    credentialCategory: "Certificate",
    recognizedBy: { "@type": "EducationalOrganization", name: SITE_NAME, url: SITE_URL },
  }

  const details: [string, string][] = [
    ["Certificate No.", cert.number],
    ["Date of issue",   fmtDate(cert.issuedAt)],
    ["Valid until",     cert.expiresAt ? fmtDate(cert.expiresAt) : "No expiry"],
    ...(cert.facilitator ? [["Facilitator", cert.facilitator] as [string, string]] : []),
  ]

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={credentialJsonLd} />

      <div role="status" className="flex items-start gap-3 rounded-sm border border-emerald-600/25 bg-emerald-50 px-4 py-3.5">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden />
        <div>
          <p className="font-body text-[0.9375rem] font-semibold text-emerald-800">Verified certificate</p>
          <p className="font-body text-[0.8125rem] text-emerald-800/80">
            This certificate is genuine and was issued by ARPS Institute.
          </p>
        </div>
      </div>

      <article className="bg-white border border-[#0474C4]/15 rounded-sm px-5 py-8 sm:px-10 sm:py-10 text-center">
        <p className="font-body text-[0.6875rem] tracking-[0.15em] uppercase text-[#0474C4] font-semibold">
          {KIND_LABEL[cert.kind]}
        </p>
        <p className="font-body text-[0.875rem] text-slate-500 mt-6">This is to certify that</p>
        <h1 className="font-heading italic text-[1.875rem] sm:text-[2.375rem] text-[#0474C4] leading-tight mt-1 wrap-break-word">
          {cert.recipientName}
        </h1>
        <p className="font-body text-[0.875rem] text-slate-500 mt-4">
          {cert.kind === "workshop" ? "has participated in" : "has successfully completed"}
        </p>
        <h2 className="font-heading text-[1.25rem] sm:text-[1.5rem] text-ink leading-snug mt-1">{cert.title}</h2>
        {cert.detailLine && <p className="font-body text-[0.8125rem] text-slate-500 mt-2">{cert.detailLine}</p>}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 mt-8 pt-6 border-t border-[#0474C4]/12 text-left">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="font-body text-[0.6875rem] tracking-[0.12em] uppercase text-slate-400 font-semibold">{label}</dt>
              <dd className="font-body text-[0.9375rem] text-ink mt-0.5">{value}</dd>
            </div>
          ))}
        </dl>
      </article>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <a
          href={cert.downloadPath}
          download
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-sm bg-[#0474C4] text-white font-body text-[0.875rem] font-semibold hover:bg-[#035E9F] transition-colors"
        >
          <Download className="h-4 w-4" aria-hidden /> Download certificate
        </a>
        <Link href={VERIFY_HOME} className="font-body text-[0.8125rem] text-[#0474C4] hover:underline text-center">
          Check another certificate
        </Link>
      </div>

      <ReportNote />
    </>
  )
}

/** The same message whatever the reason, so the page can't be used to tell a
 *  malformed number from a revoked or never-issued one. */
function NotFound({ typed }: { typed: string }) {
  return (
    <>
      <div role="alert" className="flex items-start gap-3 rounded-sm border border-amber-500/30 bg-amber-50 px-4 py-3.5">
        <SearchX className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden />
        <div>
          <h1 className="font-body text-[0.9375rem] font-semibold text-amber-900">No certificate found</h1>
          <p className="font-body text-[0.8125rem] text-amber-900/80">
            We couldn&apos;t find a certificate with that number. Check it against the certificate and try again.
          </p>
        </div>
      </div>
      <div className="bg-white border border-[#0474C4]/12 rounded-sm p-5 sm:p-7">
        <VerifyForm defaultValue={typed} />
      </div>
      <ReportNote />
    </>
  )
}

function TooManyChecks({ retryAfter }: { retryAfter: number }) {
  const wait = retryAfter < 60 ? `${retryAfter} seconds` : `${Math.ceil(retryAfter / 60)} minutes`
  return (
    <div role="alert" className="flex items-start gap-3 rounded-sm border border-slate-300 bg-white px-4 py-4">
      <Timer className="h-5 w-5 text-slate-500 shrink-0 mt-0.5" aria-hidden />
      <div>
        <h1 className="font-body text-[0.9375rem] font-semibold text-ink">Too many checks in a short time</h1>
        <p className="font-body text-[0.8125rem] text-slate-600">
          To protect certificate holders, lookups are limited. Please try again in about {wait}.
        </p>
      </div>
    </div>
  )
}

function ReportNote() {
  return (
    <p className="font-body text-[0.75rem] text-slate-500 text-center">
      Think a certificate has been forged? Tell us at{" "}
      <a href="mailto:info@iarps.com" className="text-[#0474C4] hover:underline">info@iarps.com</a>.
    </p>
  )
}
