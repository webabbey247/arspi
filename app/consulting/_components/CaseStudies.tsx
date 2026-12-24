import Link from "next/link"
import { getPublicCaseStudies } from "@/lib/public-data"
import SectionHeading, { BAND } from "./SectionHeading"
import CardSlider from "./CardSlider"

const pill = "font-body text-[0.78125rem] font-semibold px-2.5 py-1.25 rounded-full whitespace-nowrap"

/** Beyond this many, the cards slide instead of sitting in a grid. */
const GRID_MAX = 3

/** "Selected engagements": the projects switched on for the Consulting page.
 *  Hidden until there is at least one project; slides when there are more
 *  than fit on one row. */
export default async function CaseStudies() {
  const cases = await getPublicCaseStudies()
  if (cases.length === 0) return null
  const cards = cases.map(c => <CaseCard key={c.slug} c={c} />)

  return (
    <section id="work" className={`${BAND} bg-[#f3f6fa] scroll-mt-20`}>
      <SectionHeading
        label="Selected engagements" title="Work we have" accent="delivered."
        intro="A selection of the work we deliver. Each links to its full page on Research Projects."
      />
      {cases.length > GRID_MAX
        ? <CardSlider label="Selected engagements" itemLabel="project">{cards}</CardSlider>
        : <div className="grid gap-5.5 lg:grid-cols-3">{cards}</div>}
    </section>
  )
}

type CaseStudy = Awaited<ReturnType<typeof getPublicCaseStudies>>[number]

function CaseCard({ c }: { c: CaseStudy }) {
  return (
    <article className="flex flex-col rounded-[10px] border border-[#dfe6ef] bg-white overflow-hidden">
      <div className="bg-[linear-gradient(135deg,#06457F,#0b5aa3)] px-6 py-5.5">
        <p className="font-body text-[0.8125rem] font-semibold tracking-[0.1em] uppercase text-[#bcdaf5]">{c.client}</p>
        <h3 className="font-heading text-[1.3125rem] font-medium leading-[1.2] text-white mt-2">{c.title}</h3>
      </div>
      <div className="flex flex-wrap gap-2 px-6 pt-4">
        <span className={`${pill} ${c.active ? "bg-[#fff4d6] text-[#7a5a00]" : "bg-[#e6f4ea] text-[#1e6b34]"}`}>{c.active ? "Active" : "Completed"}</span>
        {c.period  && <span className={`${pill} bg-[#0474C4]/10 text-[#06457F]`}>{c.period}</span>}
        {c.service && <span className={`${pill} bg-[#0474C4]/10 text-[#06457F]`}>{c.service}</span>}
      </div>
      <dl className="grid content-start gap-3 flex-1 px-6 pt-4 pb-1.5">
        {c.story.filter(s => s.text).map(({ label, text }) => (
          <div key={label}>
            <dt className="font-body text-[0.75rem] font-bold tracking-[0.12em] uppercase text-[#0474C4]">{label}</dt>
            <dd className="font-body text-[0.9375rem] leading-relaxed text-[#1b2438] mt-0.5">{text}</dd>
          </div>
        ))}
      </dl>
      <div className="px-6 pt-4 pb-5.5">
        <Link href={`/our-research/research-projects/${c.slug}`} className="font-body font-semibold text-[#0474C4] hover:underline">
          View project <span aria-hidden>&rarr;</span>
        </Link>
      </div>
    </article>
  )
}
