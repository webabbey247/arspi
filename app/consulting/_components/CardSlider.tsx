"use client"

import { Children, useRef } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

const arrow =
  "grid place-items-center size-11 rounded-full border border-[#c9d5e3] bg-white text-[#06457F] " +
  "hover:bg-[#06457F] hover:text-white hover:border-[#06457F] transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0474C4]"

/** A row of cards that slides with arrows or a swipe: 3 visible on desktop,
 *  2 on tablet, 1 (with the next peeking in) on mobile. The arrows wrap from
 *  the last card back to the first and the other way round. */
export default function CardSlider({ label, itemLabel, children }: {
  /** What the slider holds, for screen readers ("Selected engagements"). */
  label:     string
  /** One item, for the arrow labels ("project"). */
  itemLabel: string
  children:  React.ReactNode
}) {
  const track = useRef<HTMLDivElement>(null)

  function step(dir: 1 | -1) {
    const el = track.current
    if (!el) return
    const card  = el.firstElementChild as HTMLElement | null
    const by    = (card?.offsetWidth ?? el.clientWidth) + (parseFloat(getComputedStyle(el).columnGap) || 0)
    const end   = el.scrollWidth - el.clientWidth
    const edge  = 4 // px of slack for sub-pixel scroll positions
    const left  = dir === 1
      ? (el.scrollLeft >= end - edge ? 0 : el.scrollLeft + by)
      : (el.scrollLeft <= edge ? end : el.scrollLeft - by)
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({ left, behavior: still ? "auto" : "smooth" })
  }

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={track}
        tabIndex={0}
        className="flex gap-5.5 overflow-x-auto snap-x snap-mandatory pb-1 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.map(children, child => (
          <div className="flex shrink-0 snap-start basis-[85%] sm:basis-[calc((100%-1.375rem)/2)] lg:basis-[calc((100%-2.75rem)/3)] *:w-full">
            {child}
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-3 mt-6">
        <button type="button" onClick={() => step(-1)} className={arrow} aria-label={`Previous ${itemLabel}`}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={() => step(1)} className={arrow} aria-label={`Next ${itemLabel}`}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  )
}
