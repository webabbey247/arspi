import type { IconCard } from "../content"

/** Four cards with an icon, used by "Why ARPS Institute" (tinted) and
 *  "Who we work with" (white, blue top edge). */
export default function IconCards({ cards, variant }: { cards: IconCard[]; variant: "tinted" | "accent" }) {
  return (
    <div className="grid gap-5.5 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ icon: Icon, title, body }) => (
        <div
          key={title}
          className={`rounded-[10px] p-6.5 ${variant === "tinted" ? "bg-[#f3f6fa]" : "bg-white border border-[#dfe6ef] border-t-4 border-t-[#0474C4]"}`}
        >
          <div className="grid place-items-center w-11.5 h-11.5 rounded-[10px] bg-[#0474C4]/10 mb-4.5">
            <Icon className="w-6 h-6 text-[#0474C4]" strokeWidth={1.8} aria-hidden />
          </div>
          <h3 className="font-heading text-[1.3125rem] font-medium leading-[1.2] text-[#1b2438] mb-2.5">{title}</h3>
          <p className="font-body text-[0.96875rem] leading-relaxed text-[#55627a]">{body}</p>
        </div>
      ))}
    </div>
  )
}
