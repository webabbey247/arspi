import {
  BarChart3, GraduationCap, HeartHandshake, Landmark, LayoutGrid, MonitorCheck, ShieldCheck, UsersRound,
  type LucideIcon,
} from "lucide-react"

/** Everything the Consulting page says, kept apart from how it is laid out. */

export type IconCard = { icon: LucideIcon; title: string; body: string }

export const REASONS: IconCard[] = [
  { icon: ShieldCheck,  title: "Rigour you can defend",            body: "Our consultants are experienced researchers who design studies to the standards of peer-reviewed research, so your findings stand up to funders, boards and regulators." },
  { icon: LayoutGrid,   title: "Every method under one roof",      body: "Qualitative, quantitative and mixed methods, evaluation and data analytics, matched to your question rather than to a favourite tool." },
  { icon: MonitorCheck, title: "From evidence to working systems", body: "Our research has gone on to shape working software, so recommendations come with a practical path to put them in place." },
  { icon: UsersRound,   title: "We build your capacity",           body: "As a training institute, we can teach your staff the methods we use, so the skills stay with you after the project ends." },
]

export type PracticeArea = {
  title:    string
  summary:  string
  /** [service, detail]; the detail may be empty. */
  services: [string, string][]
  receive:  string
}

export const PRACTICE_AREAS: PracticeArea[] = [
  {
    title: "Research and evidence", summary: "Reliable evidence to decide, plan or report.",
    services: [["Research design", "methods, sampling and ethics"], ["Commissioned studies", "qualitative, quantitative and mixed methods"], ["Data collection", "surveys, interviews and focus groups"], ["Evidence reviews", "systematic, rapid and literature reviews"], ["Participatory and stakeholder research", ""]],
    receive: "Tools, a clean dataset, a report and a briefing.",
  },
  {
    title: "Monitoring, evaluation and impact", summary: "Show what your programs achieve, and improve them.",
    services: [["MEL frameworks", "theory of change, logframes and indicators"], ["Baseline and endline studies", ""], ["Program evaluation", "what works, for whom and why"], ["Impact evaluation", "comparison-group designs"], ["Learning reviews and lessons learned", ""]],
    receive: "A framework, evaluation tools and a report for funders.",
  },
  {
    title: "Data, business analytics and insight", summary: "Turn your data into decisions.",
    services: [["Data cleaning and management", ""], ["Statistical and qualitative analysis", ""], ["Business analysis", "process, cost and performance reviews"], ["Dashboards and KPIs", "live reporting in Power BI or R"], ["Customer and market insight", "experience, satisfaction and retention"]],
    receive: "Analysis-ready data, a dashboard and an insight report.",
  },
  {
    title: "Strategy, policy and digital transformation", summary: "Evidence for strategy and better systems.",
    services: [["Strategy and planning", "sector scans and benchmarking"], ["Policy research and briefs", ""], ["Institutional and governance reviews", ""], ["Digital transformation", "process mapping and system requirements"], ["AI readiness and adoption advisory", ""], ["Strategic communications", "briefs, infographics and presentations"]],
    receive: "A review report, process maps and a roadmap.",
  },
  {
    title: "Capacity building and advisory", summary: "Skills that stay with your team.",
    services: [["Custom team training", "research methods, data, MEL and AI tools"], ["Methods and quality review", "designs, reports and manuscripts"], ["Proposal and grant development", ""], ["Mentoring", "for research teams and supervisors"]],
    receive: "A tailored workshop, materials and follow-up support.",
  },
]

export const SECTORS: IconCard[] = [
  { icon: GraduationCap,  title: "Universities and research institutions",     body: "Institutional research, student success and support studies, program reviews, postgraduate supervision systems and staff research training." },
  { icon: HeartHandshake, title: "NGOs, foundations and development partners", body: "Program evaluation, MEL systems, baseline and endline studies, and evidence for funding proposals." },
  { icon: Landmark,       title: "Government agencies and public bodies",      body: "Policy research, program evaluation, public sector analysis and governance reviews." },
  { icon: BarChart3,      title: "Businesses and financial services",          body: "Customer experience and market research, performance analytics, dashboards and digital transformation." },
]

export const ENGAGEMENTS = [
  { title: "Project",               bestFor: "Best for a defined study, evaluation or review",            body: "A fixed scope, timeline and fee, agreed in a written proposal." },
  { title: "Retainer",              bestFor: "Best for ongoing research and analysis needs",              body: "A set number of days each month, used as your needs arise." },
  { title: "Embedded analyst",      bestFor: "Best for teams that need extra capacity for a period",      body: "An ARPS researcher works inside your team, part time or full time." },
  { title: "Project with training", bestFor: "Best for organisations building in-house skills",           body: "We deliver the project and train your staff in the same methods as we go." },
]

export const STEPS = [
  { title: "Scoping call",         body: "A free conversation to understand your question, your context, your timeline and your budget." },
  { title: "Proposal",             body: "Within five working days, a written proposal sets out the approach, deliverables, team, timeline and fee." },
  { title: "Design and agreement", body: "We finalise the methods and tools with you, and agree on how and when we report progress." },
  { title: "Delivery",             body: "We collect and analyse the evidence, with regular check-ins so there are no surprises." },
  { title: "Report and handover",  body: "You receive the findings, a presentation to your team, and the data and tools to build on the work." },
]

/** Selected engagements. Each links to its page under Research Projects. */
export type CaseStudy = {
  slug: string; title: string; client: string; active: boolean; period: string; service: string
  challenge: string; whatWeDid: string; outcome: string
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: "customer-experience-and-organizational-success-in-fintech-service-environments",
    title: "Customer experience and organisational success in fintech", client: "PadiePay Global Payment",
    active: false, period: "Oct 2025 to Apr 2026", service: "Business and customer insight",
    challenge: "PadiePay, like many fintech companies, faced pressure to keep customers satisfied, trusting and loyal in a crowded digital market, while support systems were fragmented and service performance was hard to monitor.",
    whatWeDid: "We studied how digital platforms, customer analytics, automated engagement and real-time support could improve satisfaction, trust and efficiency, and proposed a central framework for managing customer relationships and service performance.",
    outcome:   "The study showed that integrated, technology-supported engagement and service management improve customer satisfaction, trust, responsiveness and efficiency, and gave PadiePay a framework for data-driven service decisions.",
  },
  {
    slug: "transformation-of-mentorship-and-learning-management-practices",
    title: "Transformation of mentorship and learning management practices", client: "ERRCD Forum",
    active: true, period: "Since Nov 2025", service: "Digital transformation advisory",
    challenge: "Postgraduate supervision and academic mentorship often depend on manual coordination, leading to delayed feedback, unclear progress tracking and heavy supervisor workloads.",
    whatWeDid: "We are studying how a central digital system can support structured mentorship, supervision coordination, communication and milestone tracking, and building an integrated framework for it.",
    outcome:   "The framework from this research shapes MentorTrack, our mentorship and learning management platform.",
  },
  {
    slug: "a-technology-driven-approach-to-transparent-case-and-complaint-management",
    title: "Transparent case and complaint management", client: "ERRCD Forum",
    active: false, period: "Jan 2024 to Dec 2025", service: "Institutional and governance review",
    challenge: "Institutions handling complaints and disputes by hand faced poor documentation, slow responses, weak accountability and no reliable reporting, which eroded trust.",
    whatWeDid: "We examined governance principles, workflow efficiency and accessibility, and developed a conceptual and operational model for transparent case management with digital workflows, central records, automated tracking and secure reporting.",
    outcome:   "The model from this research shapes ResolveRite, our dispute and case management platform.",
  },
]

export const FAQS = [
  { q: "How long does a typical project take?",                 a: "Most studies and evaluations take six weeks to six months, depending on scope and data collection. We agree the timeline with you in the proposal." },
  { q: "How much does a consulting project cost?",              a: "Every project is priced to its scope. After a free scoping call, we send a written proposal with a fixed fee or a day rate, so you know the cost before work begins." },
  { q: "Do you work outside the United States?",                a: "Yes. We work remotely with organisations worldwide and arrange in-country data collection where a project needs it." },
  { q: "How do you handle confidential data?",                  a: "We follow research ethics standards, sign confidentiality agreements on request, store data securely, and use or share it only as agreed with you." },
  { q: "Can you respond to our tender or request for proposals?", a: "Yes. Send us the tender documents and we will tell you quickly whether we can bid, and with what team." },
  { q: "Can you train our staff as part of the project?",       a: "Yes. Our project with training option combines delivery with hands-on training, drawing on our research training programs." },
]

export const CONSULTING_EMAIL = "Consultus@iarps.com"
