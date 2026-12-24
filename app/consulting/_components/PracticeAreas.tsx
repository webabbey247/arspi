import { PRACTICE_AREAS } from "../content"

/** One collapsible panel per practice area; the first starts open. Native
 *  <details>, so it works without JavaScript and with the keyboard. */
export default function PracticeAreas() {
  return (
    <div className="grid gap-4">
      {PRACTICE_AREAS.map((area, i) => (
        <details
          key={area.title}
          open={i === 0}
          className="group rounded-[10px] border border-[#dfe6ef] bg-white overflow-hidden open:border-[#0474C4]/45 open:shadow-[0_10px_30px_rgba(6,69,127,.08)]"
        >
          <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer grid grid-cols-[2.5rem_minmax(0,1fr)_2rem] sm:grid-cols-[3.5rem_minmax(0,1fr)_2rem] gap-3 sm:gap-4.5 items-center p-4.5 sm:px-6.5 sm:py-5.5">
            <span className="font-heading italic text-[1.5rem] sm:text-[1.875rem] text-[#0474C4]">{String(i + 1).padStart(2, "0")}</span>
            <span>
              <span className="block font-heading text-[1.25rem] sm:text-[1.5rem] font-medium leading-[1.12] text-[#1b2438]">{area.title}</span>
              <span className="block font-body text-[0.96875rem] text-[#55627a] mt-1">{area.summary}</span>
            </span>
            <span aria-hidden className="grid place-items-center w-8 h-8 rounded-full border-[1.5px] border-[#dfe6ef] text-[#0474C4] text-[1.25rem] leading-none transition-transform duration-200 group-open:rotate-45 group-open:border-[#0474C4]">+</span>
          </summary>
          <div className="grid gap-7 px-4.5 pb-5 sm:px-6.5 sm:pb-6.5 lg:pl-25 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <ul className="grid gap-2.5">
              {area.services.map(([service, detail]) => (
                <li key={service} className="relative pl-5.5 font-body text-[0.96875rem] text-[#1b2438] before:absolute before:left-0 before:top-[0.62em] before:w-2 before:h-2 before:rounded-xs before:bg-[#0474C4]">
                  <span className="font-semibold">{service}</span>{detail && `: ${detail}`}
                </li>
              ))}
            </ul>
            <div className="self-start rounded-lg bg-[#f3f6fa] px-5 py-4.5">
              <p className="font-body text-[0.75rem] font-bold tracking-[0.12em] uppercase text-[#06457F] mb-1.5">You receive</p>
              <p className="font-body text-[0.9375rem] text-[#1b2438]">{area.receive}</p>
            </div>
          </div>
        </details>
      ))}
    </div>
  )
}
