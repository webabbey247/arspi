import { PRACTICE_AREAS } from "../content"

export default function ConsultingHero() {
  return (
    <section className="relative w-full overflow-hidden text-[#F7F3ED] bg-[radial-gradient(ellipse_at_70%_20%,#0d2140,#081325_65%)]">
      {/* Faint grid, as on the other page heroes. */}
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(rgba(120,160,220,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(120,160,220,.08)_1px,transparent_1px)] bg-size-[64px_64px]" />
      <div className="relative px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 pt-[clamp(2.25rem,4.5vw,4rem)] pb-[clamp(3rem,6vw,5.5rem)] grid gap-14 items-center lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          <p className="font-body text-[0.8125rem] font-semibold tracking-[0.14em] uppercase text-[#7fb4e6] mb-3.5">Consulting</p>
          <h1 className="font-heading text-[clamp(2.5rem,5.6vw,4.25rem)] font-medium leading-[1.12] text-balance">
            Evidence your organisation <span className="font-heading italic text-[#3d9be0]">can act on.</span>
          </h1>
          <p className="font-body mt-5.5 text-[1.125rem] leading-relaxed text-[#c9d6e6] max-w-150">
            ARPS Institute works with universities, NGOs, government agencies and businesses to answer hard questions with rigorous
            research, clear data and practical advice. We design the study, gather and analyse the evidence, and turn it into
            decisions, systems and stronger teams.
          </p>
          <div className="flex flex-wrap gap-3.5 mt-8.5">
            <a href="#proposal" className="inline-flex items-center justify-center min-h-12 px-6.5 rounded-md border-2 border-[#0474C4] bg-[#0474C4] hover:bg-[#035d9e] hover:border-[#035d9e] text-white font-body text-[0.9375rem] font-semibold tracking-[0.06em] uppercase transition-colors">
              Request a Proposal
            </a>
            <a href="#work" className="inline-flex items-center justify-center min-h-12 px-6.5 rounded-md border-2 border-[#cfe3f6]/60 hover:bg-white/8 text-[#cfe3f6] font-body text-[0.9375rem] font-semibold tracking-[0.06em] uppercase transition-colors">
              See Our Work
            </a>
          </div>
        </div>

        <aside aria-label="Practice areas" className="rounded-[10px] border border-[#7fb4e6]/25 bg-[#0d284e]/65 p-7">
          <h2 className="font-heading text-[1.25rem] font-medium mb-4">Five practice areas</h2>
          <ol className="grid gap-3">
            {PRACTICE_AREAS.map((area, i) => (
              <li key={area.title} className="flex items-center gap-3.5 font-body text-[0.9375rem] text-[#dbe6f2]">
                <span className="grid place-items-center shrink-0 w-8 h-8 rounded-full bg-[#0474C4]/35 text-white text-[0.8125rem] font-semibold">{i + 1}</span>
                {area.title}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  )
}
