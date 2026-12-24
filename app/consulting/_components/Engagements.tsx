import { ENGAGEMENTS } from "../content"

export default function Engagements() {
  return (
    <div className="grid gap-5.5 sm:grid-cols-2 lg:grid-cols-4">
      {ENGAGEMENTS.map(e => (
        <div key={e.title} className="rounded-[10px] border border-white/14 bg-white/6 p-6.5">
          <h3 className="font-heading text-[1.375rem] font-medium text-white mb-2">{e.title}</h3>
          <p className="font-body text-[0.8125rem] font-semibold tracking-[0.08em] uppercase text-[#7fc0f2] mb-2.5">{e.bestFor}</p>
          <p className="font-body text-[0.96875rem] leading-relaxed text-[#d5e2f0]">{e.body}</p>
        </div>
      ))}
    </div>
  )
}
