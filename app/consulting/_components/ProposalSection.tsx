import { CONSULTING_EMAIL } from "../content"
import ProposalForm from "./ProposalForm"

export default function ProposalSection() {
  return (
    <section id="proposal" className="w-full scroll-mt-20 px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-[clamp(3.5rem,7vw,6rem)] text-[#F7F3ED] bg-[radial-gradient(ellipse_at_20%_0%,#0d2140,#081325_70%)]">
      <div className="grid gap-14 items-start lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <div>
          <p className="font-body text-[0.8125rem] font-semibold tracking-[0.14em] uppercase text-[#7fb4e6] mb-3.5">Request a proposal</p>
          <h2 className="font-heading text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.12] text-balance">
            Let&apos;s talk about your <span className="font-heading italic text-[#3d9be0]">next project.</span>
          </h2>
          <p className="font-body mt-4.5 text-[1.0625rem] leading-relaxed text-[#c9d6e6]">
            Tell us what you need to know or achieve. We will reply within two working days to arrange a free scoping call.
          </p>
          <p className="font-body mt-6.5 text-[#c9d6e6]">
            Prefer email? Write to <a href={`mailto:${CONSULTING_EMAIL}`} className="font-semibold text-[#9fd0f7] hover:underline">{CONSULTING_EMAIL}</a>.
          </p>
        </div>
        <ProposalForm />
      </div>
    </section>
  )
}
