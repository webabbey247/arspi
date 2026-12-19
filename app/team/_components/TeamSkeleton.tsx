import { CARD_GRID, PAGE_BODY, photoWidth } from "./layout"

/** Same layout as the loaded page: category heading, then photo, name,
 *  position and a three-line bio per card. */
export default function TeamSkeleton() {
  return (
    <div className={PAGE_BODY} role="status" aria-label="Loading team">
      {[0, 1].map(section => (
        <div key={section} className="animate-pulse">
          <div className="h-9 sm:h-10 md:h-12 w-56 sm:w-72 bg-[#f0efec] rounded mb-8 sm:mb-10" />
          <div className={CARD_GRID}>
            {Array.from({ length: 4 }).map((_, i) => (
              // The fourth card would sit alone on the three-column layout.
              <div key={i} className={i === 3 ? "sm:hidden lg:block" : undefined}>
                <div className={`${photoWidth(section)} aspect-square bg-[#f5f4f1] mb-4`} />
                <div className="h-4 w-2/3 bg-[#f0efec] rounded" />
                <div className="h-3 w-4/5 bg-[#f0efec] rounded mt-2.5" />
                <div className="mt-4 space-y-2.5">
                  <div className="h-3 bg-[#f5f4f1] rounded" />
                  <div className="h-3 bg-[#f5f4f1] rounded" />
                  <div className="h-3 w-3/4 bg-[#f5f4f1] rounded" />
                </div>
                <div className="h-3 w-20 bg-[#f0efec] rounded mt-3.5" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
