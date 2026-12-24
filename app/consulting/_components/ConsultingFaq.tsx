import { FAQS } from "../content"

export default function ConsultingFaq() {
  return (
    <div className="grid gap-3 max-w-215">
      {FAQS.map(f => (
        <details key={f.q} className="group rounded-lg border border-[#dfe6ef] bg-white">
          <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center justify-between gap-4 px-5.5 py-4.5 font-body font-semibold text-[1.0625rem] text-[#1b2438]">
            {f.q}
            <span aria-hidden className="text-[#0474C4] text-[1.375rem] font-normal leading-none transition-transform duration-200 group-open:rotate-45">+</span>
          </summary>
          <p className="px-5.5 pb-5 font-body leading-relaxed text-[#55627a]">{f.a}</p>
        </details>
      ))}
    </div>
  )
}
