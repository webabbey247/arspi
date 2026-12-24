import { getPublicGlobalOffices } from "@/lib/public-data"
import OfficeCard from "./OfficeCard"

/** The main office, beside the Contact page form. Hidden when none is set. */
export default async function MainOffice({ className = "" }: { className?: string }) {
  const main = (await getPublicGlobalOffices()).find(o => o.isMain)
  if (!main) return null

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      <div>
        <p className="font-body text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#637AA3]">Our Presence</p>
        <h2 className="font-heading text-[1.25rem] sm:text-[1.375rem] tracking-[-0.01em] leading-tight font-semibold text-[#0474C4] mt-1">
          Main Office
        </h2>
      </div>
      <OfficeCard office={main} className="bg-[#EDF2FB]/60" />
    </div>
  )
}
