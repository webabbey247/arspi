import { STEPS } from "../content"

/** Numbered steps: a row joined by a line on wide screens, a list below that. */
export default function ProcessSteps() {
  return (
    <ol className="grid gap-5.5 lg:grid-cols-5 lg:gap-4.5">
      {STEPS.map((step, i) => (
        <li key={step.title} className="relative pl-15 min-h-10.5 lg:pl-0 lg:pt-14.5">
          <span aria-hidden className="absolute left-0 top-0 grid place-items-center w-10.5 h-10.5 rounded-full bg-[#0474C4] text-white font-body font-semibold">{i + 1}</span>
          {i < STEPS.length - 1 && <span aria-hidden className="hidden lg:block absolute top-5 left-13 -right-2.5 h-0.5 bg-[#dfe6ef]" />}
          <h3 className="font-heading text-[1.25rem] font-medium text-[#1b2438] mb-2">{step.title}</h3>
          <p className="font-body text-[0.9375rem] leading-relaxed text-[#55627a]">{step.body}</p>
        </li>
      ))}
    </ol>
  )
}
