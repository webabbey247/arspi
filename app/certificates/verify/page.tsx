import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { parseCertificateRef, verifyPath, VERIFY_HOME } from "@/lib/certificate-ref"
import { SITE_NAME, absoluteUrl } from "@/lib/seo"
import VerifyForm from "./VerifyForm"

export const metadata: Metadata = {
  title: `Verify a Certificate · ${SITE_NAME}`,
  description: "Check that an ARPS Institute certificate is genuine. Enter the certificate number printed on it.",
  alternates: { canonical: absoluteUrl(VERIFY_HOME) },
}

type Props = { searchParams: Promise<{ number?: string }> }

export default async function VerifyIndexPage({ searchParams }: Props) {
  const { number } = await searchParams
  const typed = number?.trim() ?? ""
  const ref = typed ? parseCertificateRef(typed) : null
  if (ref) redirect(ref.kind === "number" ? verifyPath(ref.value) : verifyPath(ref.value))

  return (
    <>
      <header>
        <p className="font-body text-[0.6875rem] tracking-[0.15em] uppercase text-[#0474C4] font-semibold mb-3">
          Certificate verification
        </p>
        <h1 className="font-heading text-3xl md:text-4xl text-ink leading-tight mb-3">Verify a certificate</h1>
        <p className="font-body text-[0.9375rem] text-slate-600 leading-relaxed">
          Employers and institutions can confirm that an ARPS Institute certificate is genuine.
          Scan the QR code on the certificate, or enter its number below.
        </p>
      </header>
      <div className="bg-white border border-[#0474C4]/12 rounded-sm p-5 sm:p-7">
        <VerifyForm
          defaultValue={typed}
          error={typed ? "That isn't a certificate number. It looks like ARPS-2026-00042." : undefined}
        />
      </div>
    </>
  )
}
