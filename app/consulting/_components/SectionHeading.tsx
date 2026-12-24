/** Eyebrow, title with an italic accent, and an intro: the head of every
 *  Consulting page section. `dark` is for the navy and midnight bands. */
export default function SectionHeading({ label, title, accent, intro, dark = false }: {
  label:  string
  title:  string
  accent: string
  intro?: string
  dark?:  boolean
}) {
  return (
    <div className="max-w-205 mb-10">
      <p className={`font-body text-[0.8125rem] font-semibold tracking-[0.14em] uppercase mb-3.5 ${dark ? "text-[#7fb4e6]" : "text-[#0474C4]"}`}>
        {label}
      </p>
      <h2 className={`font-heading text-[clamp(1.875rem,3.6vw,2.75rem)] font-medium leading-[1.12] text-balance ${dark ? "text-[#F7F3ED]" : "text-[#1b2438]"}`}>
        {title} <span className={`font-heading italic ${dark ? "text-[#7fc0f2]" : "text-[#0474C4]"}`}>{accent}</span>
      </h2>
      {intro && (
        <p className={`font-body text-[1.0625rem] leading-relaxed mt-3.5 ${dark ? "text-[#b9d3ee]" : "text-[#55627a]"}`}>{intro}</p>
      )}
    </div>
  )
}

/** Side padding shared with the rest of the site's pages. */
export const BAND = "w-full px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-[clamp(3.5rem,7vw,6rem)]"
