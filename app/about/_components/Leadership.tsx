import Image from "next/image"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { getPublicTeam } from "@/lib/public-data"

/** The About page's leadership section: one card per Team page category that
 *  has published profiles, so the names always match the Team page. Hidden
 *  until at least one category has members. */
export default async function Leadership() {
  const categories = await getPublicTeam()
    .then(all => all.filter(c => c.members.length > 0))
    .catch((err: unknown) => {
      console.error("[about] team categories", err)
      return []
    })
  if (categories.length === 0) return null

  return (
    <section className="font-body bg-[#F9F9FB] py-12 sm:py-16 md:py-20 px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 w-full">
      <div className="mb-10 sm:mb-12 md:mb-14">
        <p className="font-body text-[0.6875rem] sm:text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#0474C4] mb-3 sm:mb-4">
          Leadership
        </p>
        <h2 className="font-heading text-[1.5rem] sm:text-[1.625rem] md:text-[1.75rem] tracking-[-0.01em] leading-tight font-semibold text-[#071639] mb-4 sm:mb-5">
          Life at ARPS Institute
        </h2>
        <p className="font-body text-[0.9375rem] sm:text-[1rem] tracking-[-0.005em] leading-[1.7] font-normal text-slate-600 max-w-145">
          ARPS Institute focuses on professional, research, and leadership development fields, providing accessible and high-quality training across key disciplines worldwide. We do not provide clinical or medical training.
        </p>
      </div>
      <div className="max-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-7 md:gap-8 items-start">
        <div className="relative w-full aspect-3/4 max-w-2xl h-72 sm:h-80 md:h-90 lg:h-100 overflow-hidden">
          <Image
            src="/images/about-arps.webp"
            alt="ARPS Institute team"
            width={672}
            height={400}
            className="object-cover object-top grayscale-10 rounded"
          />
        </div>

        <div className="flex flex-col gap-3 sm:gap-4 self-start lg:pl-8">
          {categories.map(c => (
            <div key={c.id} className="bg-white p-6 sm:p-8 md:p-12">
              <h3 className="font-heading text-2xl sm:text-3xl font-light text-[#1a1a1a] tracking-tight leading-tight mb-4 sm:mb-5">
                {c.name}
              </h3>
              <Link
                href="/team"
                className="inline-flex items-center gap-2 text-[#0474C4] text-xs sm:text-sm font-semibold uppercase tracking-widest hover:gap-4 transition-all duration-200 group"
              >
                Read more
                <ChevronRight className="text-lg leading-none group-hover:translate-x-1 transition-transform duration-200" />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
