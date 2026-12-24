import { getPublicGlobalOffices } from "@/lib/public-data"
import OfficeCard from "./OfficeCard"

/** "Global Offices & Operations": every active office except the main one,
 *  which sits beside the Contact page form. Hidden when there are none. */
export default async function GlobalOfficesSection() {
  const offices = (await getPublicGlobalOffices()).filter(o => !o.isMain)
  if (offices.length === 0) return null

  return (
    <section className="px-4 sm:px-6 md:px-10 lg:px-16 py-10 md:py-14 lg:py-16 bg-[#EDF2FB] w-full">
      <div className="max-w-350 flex flex-col gap-5 mx-auto">
        <p className="font-body text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#637AA3]">Our Presence</p>
        <h2 className="font-heading text-[1.5rem] sm:text-[1.75rem] tracking-[-0.01em] leading-tight font-semibold text-[#0474C4]">
          Global Offices &amp; Operations
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {offices.map(o => <OfficeCard key={o.id} office={o} className="bg-white/90" />)}
        </div>
      </div>
    </section>
  )
}
