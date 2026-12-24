import type { OfficeRegion } from "@/services/global-office.service"
import type { getPublicGlobalOffices } from "@/lib/public-data"

export type PublicOffice = Awaited<ReturnType<typeof getPublicGlobalOffices>>[number]

const REGION_LABELS: Record<OfficeRegion, string> = {
  AFRICA:      "Africa",
  AMERICAS:    "Americas",
  ASIA:        "Asia",
  EUROPE:      "Europe",
  OCEANIA:     "Oceania",
  MIDDLE_EAST: "Middle East",
}

/** One office: region, city, address, phone, emails and map link. */
export default function OfficeCard({ office: o, className = "" }: { office: PublicOffice; className?: string }) {
  const addrLines = [o.addressLine1, o.addressLine2, [o.postalCode, o.city, o.country].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("\n")

  return (
    <div className={`border border-[#0474C4]/25 rounded p-5 sm:p-6 ${className}`}>
      <div className="font-body text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#637AA3] mb-2">
        {REGION_LABELS[o.region]}
      </div>
      <div className="font-heading text-[1.25rem] sm:text-[1.375rem] tracking-[-0.005em] leading-[1.3] font-medium text-[#0474C4] mb-3">
        {o.city}, {o.country}
      </div>
      <div className="font-body text-[0.875rem] leading-[1.6] text-black whitespace-pre-line mb-2">{addrLines}</div>

      {o.phone && <div className="font-body text-[0.75rem] leading-normal text-[#637AA3]">{o.phone}</div>}
      {[o.email, o.secondaryEmail].filter(Boolean).map(email => (
        <a key={email} href={`mailto:${email}`} className="font-body text-[0.75rem] leading-normal text-[#0474C4] hover:underline block mt-1 break-all">
          {email}
        </a>
      ))}
      {o.mapUrl && (
        <a href={o.mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-3 font-body text-[0.6875rem] tracking-[0.07em] uppercase font-medium text-[#0474C4] hover:text-[#06457F]">
          View on map
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
        </a>
      )}
    </div>
  )
}
