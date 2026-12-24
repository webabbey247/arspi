import type { Metadata } from "next"
import withLayout from "@/hooks/useLayout"
import { REASONS, SECTORS } from "./content"
import SectionHeading, { BAND } from "./_components/SectionHeading"
import ConsultingHero from "./_components/ConsultingHero"
import IconCards from "./_components/IconCards"
import PracticeAreas from "./_components/PracticeAreas"
import Engagements from "./_components/Engagements"
import ProcessSteps from "./_components/ProcessSteps"
import CaseStudies from "./_components/CaseStudies"
import ConsultingFaq from "./_components/ConsultingFaq"
import ProposalSection from "./_components/ProposalSection"

export const metadata: Metadata = {
  title:       "Consulting",
  description: "ARPS Institute consulting: research, evaluation, data and business analytics, strategy and capacity building for universities, NGOs, government and businesses.",
}

const ConsultingPage = () => (
  <>
    <ConsultingHero />

    <section className={`${BAND} bg-white`}>
      <SectionHeading
        label="Why ARPS Institute" title="Rigorous evidence for" accent="real-world decisions."
        intro="We combine proven research methods with practical, decision-ready advice, and we leave your team stronger than we found it."
      />
      <IconCards cards={REASONS} variant="tinted" />
    </section>

    <section id="services" className={`${BAND} bg-[#f3f6fa] scroll-mt-20`}>
      <SectionHeading
        label="Practice areas and services" title="What we" accent="do for you."
        intro="Our consulting work covers five practice areas. Open any area to see its services and what you receive."
      />
      <PracticeAreas />
    </section>

    <section className={`${BAND} bg-white`}>
      <SectionHeading
        label="Who we work with" title="Four kinds of organisations," accent="one standard of evidence."
        intro="We serve four kinds of organisations, across the United States and beyond."
      />
      <IconCards cards={SECTORS} variant="accent" />
    </section>

    <section className={`${BAND} bg-[#06457F]`}>
      <SectionHeading
        dark label="How we engage" title="Four ways to" accent="work with us."
        intro="Clients can work with us in four ways, depending on the size of the need and how long it lasts."
      />
      <Engagements />
    </section>

    <section className={`${BAND} bg-white`}>
      <SectionHeading label="How a project runs" title="Five clear steps," accent="no surprises." intro="Every engagement follows the same five steps." />
      <ProcessSteps />
    </section>

    <section id="work" className={`${BAND} bg-[#f3f6fa] scroll-mt-20`}>
      <SectionHeading
        label="Selected engagements" title="Work we have" accent="delivered."
        intro="A selection of the work we deliver. Each links to its full page on Research Projects."
      />
      <CaseStudies />
    </section>

    <section className={`${BAND} bg-white`}>
      <SectionHeading label="Frequently asked questions" title="Before you" accent="get in touch." />
      <ConsultingFaq />
    </section>

    <ProposalSection />
  </>
)

export default withLayout(ConsultingPage)
