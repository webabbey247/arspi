import type { Metadata } from "next"
import RichText from "@/components/ui/RichText"
import { sanitizeRich } from "@/lib/sanitize"
import { notFound } from "next/navigation"
import { draftMode } from "next/headers"
import Link from "next/link"
import Image from "next/image"
import { cache } from "react"
import {
  getProgramBySlug, getProgramCards, getPublishedProgramLinks, getPublishedProgramFacilitators,
} from "@/services/program.service"
import withLayout from "@/hooks/useLayout"
import EnrollCTA from "./EnrollCTA"
import { ACCESS_MONTHS, ACCESS_PERIOD_TEXT } from "@/lib/enrollment-access"
import ShareButton from "./ShareButton"
import CurriculumAccordion from "./CurriculumAccordion"
import FaqAccordion from "./FaqAccordion"
import InstructorProfileModal, { type InstructorProgramStat } from "./InstructorProfileModal"
import JsonLd from "@/components/seo/JsonLd"
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, absoluteUrl, metaDescription } from "@/lib/seo"
import { getSession } from "@/lib/session"
import PreviewBanner from "@/components/programs/PreviewBanner"
import StaffViewBar from "@/components/programs/StaffViewBar"
import { fmtPrice } from "@/lib/format"
import { countLessonKinds, fmtLessonKinds } from "@/lib/curriculum-outline"
import type { ProgressChapter } from "@/lib/curriculum-progress"

// Belt-and-braces cache safety net: program create/update/delete already call
// bumpProgramDetailCache() to invalidate this exact path immediately, but this
// bounds how stale any path can ever get (including a path a bot/preview hit
// as "not found" before the program was published) to 5 minutes, even if some
// future write path forgets to invalidate explicitly.
export const revalidate = 300

// ── Types ─────────────────────────────────────────────────────────────────────

type CatMeta = { id: string; label: string; color: string; bg: string }
type PageModule = { week?: string; title: string; desc?: string; topics?: string[] }
type PageFaq = { q: string; a: string }

type RelatedProgram = {
  slug: string; title: string; duration: string; categoryLabel: string
  thumbnail: string | null; price: number; rating: number | null
}

type PageProgram = {
  id:             string
  title:          string
  slug:           string
  description:    string
  thumbnail:      string | null
  price:          number
  level:          string
  duration:       string
  format:         string | null
  nextIntake:     string | null
  cohortSize:     number | null
  rating:         number | null
  reviewCount:    number | null
  enrolledCount:  number | null
  countriesCount: number | null
  overview:       string | null
  outlineIntro:   string | null
  entryRequirements: string
  objectives:     string[]
  audience:       string[]
  modules:        PageModule[]
  /** "22 lessons, 5 assignments and 1 final project". */
  outlineCounts:  string
  faqs:           PageFaq[]
  included:       string[]
  instructor: {
    name:        string | null
    title:       string | null
    bio:         string | null
    initials:    string | null
    credentials: string[]
  }
  cat: CatMeta
  related: RelatedProgram[]
  moreByInstructor: RelatedProgram[]
  /** Everyone in the programme's facilitators list, each with their own
   *  stats from the published programmes that name them. */
  facilitators: FacilitatorCard[]
  instructorProgramCount:  number
  instructorPrograms:      InstructorProgramStat[]
  instructorAvgRating:     string | null
  instructorTotalReviews:  number
}

type FacilitatorCard = {
  name:           string
  title:          string | null
  bio:            string | null
  initials:       string
  imageUrl:       string | null
  programmeCount: number
  avgRating:      string | null
  totalReviews:   number
  programs:       InstructorProgramStat[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const DEFAULT_CAT: CatMeta = {
  id: "general", label: "Professional Development", color: "#0474C4", bg: "#EEF6FF",
}

/** The programme's category exactly as named in the admin. (This used to
 *  fuzzy-match the name against the old fixed list in lib/data, so e.g.
 *  "Leadership and Management" showed as "Management Sciences".) */
function catMetaFor(name?: string | null): CatMeta {
  const label = name?.trim()
  return label ? { ...DEFAULT_CAT, label } : DEFAULT_CAT
}

/** Fisher-Yates shuffle — used to randomize the "You May Also Like" picks. */
function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function toStrArr(v: unknown): string[] {
  return Array.isArray(v) ? (v as string[]) : []
}

function toModules(v: unknown): PageModule[] {
  if (!Array.isArray(v)) return []
  return (v as Record<string, unknown>[]).map((m) => ({
    week:   m.week as string | undefined,
    title:  (m.title as string) ?? "",
    // Sanitised here so the client accordion can render it without
    // shipping the sanitiser to the browser.
    desc:   sanitizeRich(m.desc as string | undefined),
    topics: m.lessons
      ? (m.lessons as { title: string }[]).map((l) => l.title)
      : toStrArr(m.topics),
  }))
}

function toFaqs(v: unknown): PageFaq[] {
  if (!Array.isArray(v)) return []
  return (v as { q: string; a: string }[])
    .filter((f) => f.q && f.a)
    .map((f) => ({ q: f.q, a: sanitizeRich(f.a) }))
}

// ── Small shared bits ────────────────────────────────────────────────────────

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 font-body text-[10.5px] tracking-[0.18em] uppercase text-[#128C6E]">
      <span className="w-4.5 h-px bg-[#128C6E]" />
      {children}
    </div>
  )
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-heading font-medium text-[32px] leading-[1.15] tracking-[-0.015em] text-[#0B2239] max-[760px]:text-[26px]">
      {children}
    </h2>
  )
}

// ── Program mini card (You May Also Like / More by Instructor) ─────────────────

function ProgramMiniCard({ program }: { program: RelatedProgram }) {
  const price = fmtPrice(program.price)
  return (
    <Link
      href={`/programs/${program.slug}`}
      className="block bg-white border border-[#E1E8F4] rounded-[3px] overflow-hidden text-[#1C2430] hover:border-[#0B6FC4] transition-colors duration-200"
    >
      <div className="relative aspect-video bg-[#EFEAE1]">
        {program.thumbnail ? (
          <Image src={program.thumbnail} alt={program.title} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-contain bg-[#0B1625]" />
        ) : (
          <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(135deg,#EFEAE1 0 8px,#E7E1D6 8px 16px)" }} />
        )}
      </div>
      <div className="px-4.5 pt-4 pb-4.5">
        <div className="font-body text-[10px] tracking-[0.14em] uppercase text-[#0B6FC4]">{program.categoryLabel}</div>
        <div className="mt-2 font-heading text-[17px] leading-[1.3] text-[#0B2239] line-clamp-2 min-h-[2.6em]">{program.title}</div>
        <div className="mt-3 pt-3 border-t border-[#EFEAE1] flex items-center justify-between font-body text-[13px] text-[#6B7684]">
          <span>{program.rating != null ? `★ ${program.rating}` : program.duration}</span>
          <span className="text-[#0B2239]">{price}</span>
        </div>
      </div>
    </Link>
  )
}

// ── Purchase card — sticky rail, overlaps the hero via CSS grid row-span ───────

function PurchaseCard({ prog }: { prog: PageProgram }) {
  const priceLabel = fmtPrice(prog.price)
  const bullets = prog.included.length > 0
    ? prog.included.slice(0, 4)
    : [prog.duration, "Verified digital certificate"].filter(Boolean)

  return (
    <div className="bg-white rounded-[4px] overflow-hidden shadow-[0_24px_60px_rgba(6,28,50,0.28)] text-[#1C2430]">
      {/* Preview */}
      <div className="relative aspect-video flex items-center justify-center" style={{ background: "repeating-linear-gradient(135deg,#E7E2D9 0 8px,#DFD9CE 8px 16px)" }}>
        {/* Above the fold beside the hero — fetch it early, at sidebar width. */}
        {prog.thumbnail && <Image src={prog.thumbnail} alt={prog.title} fill preload sizes="(min-width: 901px) 372px, 100vw" className="object-contain bg-[#0B1625]" />}
        <button
          type="button"
          className="relative z-10 w-13 h-13 rounded-full bg-white shadow-[0_6px_18px_rgba(0,0,0,0.2)] cursor-pointer text-[#0A3D6B] text-[15px] flex items-center justify-center pl-[3px]"
        >
          ▶
        </button>
        <div className="absolute left-3.5 bottom-3 z-10 font-body text-[11px] tracking-[0.1em] uppercase text-[#5A6675]">
          Preview this program
        </div>
      </div>

      {/* Body */}
      <div className="px-6 pt-5.5 pb-6">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <div className="font-heading text-[32px] leading-none text-[#0A3D6B]">{priceLabel}</div>
            <div className="mt-1.5 font-body text-[13px] text-[#6B7684]">
              {prog.price > 0 ? "One-time payment" : "No payment required"}
            </div>
          </div>
          <div className="font-body text-[11px] tracking-[0.12em] uppercase text-[#0E6E57] bg-[#E8F5F0] px-2.25 py-1.25 rounded-[3px] whitespace-nowrap">
            Open enrollment
          </div>
        </div>

        <div className="mt-5 rounded-[3px] border border-[#E9D9B5] bg-[#FBF6EA] px-4 py-3">
          <div className="font-body text-[10.5px] tracking-[0.16em] uppercase text-[#8A6516]">Entry requirements</div>
          <p className="mt-1.5 font-body text-[13px] leading-[1.5] text-[#3E4A59]">{prog.entryRequirements}</p>
        </div>

        <EnrollCTA
          programSlug={prog.slug}
          className="mt-5 w-full h-12 rounded-[3px] bg-[#0B6FC4] hover:bg-[#0A5CA5] text-white font-body text-[13px] font-semibold tracking-[0.14em] uppercase transition-colors duration-200"
        >
          Enroll Now
        </EnrollCTA>

        <div className="mt-3.5 flex justify-center">
          <ShareButton className="font-body text-[12.5px] text-[#6B7684] hover:text-[#0A3D6B] transition-colors duration-200 cursor-pointer" />
        </div>

        <div className="mt-5.5 pt-5 border-t border-[#EAE5DC]">
          <div className="font-body text-[10.5px] tracking-[0.16em] uppercase text-[#5A6675]">In this program</div>
          <div className="grid gap-2.5 mt-3">
            {[...bullets, ACCESS_PERIOD_TEXT].map((item) => (
              <div key={item} className="flex gap-2.25">
                <span className="text-[#128C6E] shrink-0">✓</span>
                <span className="font-body text-[13.5px] leading-[1.45] text-[#3E4A59]">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Resolve program from DB ───────────────────────────────────────────────────

function pickFirstFacilitator(v: unknown): {
  name: string | null
  title: string | null
  bio: string | null
  initials: string | null
  credentials: string[]
} {
  if (!Array.isArray(v) || v.length === 0) {
    return { name: null, title: null, bio: null, initials: null, credentials: [] }
  }
  const f = v[0] as Record<string, unknown>
  const name = (f.name as string) ?? null
  const initials = name
    ? name.split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join("").slice(0, 4)
    : null
  const credsRaw = f.credentials
  const credentials = typeof credsRaw === "string"
    ? credsRaw.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    : Array.isArray(credsRaw) ? (credsRaw as string[]) : []
  return {
    name,
    title:    (f.title as string) ?? null,
    bio:      (f.bio   as string) ?? null,
    initials,
    credentials,
  }
}

/** Every named facilitator on a programme, in the order the editor lists them. */
function parseFacilitators(v: unknown): Omit<FacilitatorCard, "programmeCount" | "avgRating" | "totalReviews" | "programs">[] {
  if (!Array.isArray(v)) return []
  return (v as Record<string, unknown>[]).flatMap(f => {
    const name = typeof f?.name === "string" ? f.name.trim() : ""
    if (!name) return []
    return [{
      name,
      title:    typeof f.title === "string" && f.title.trim() ? f.title.trim() : null,
      bio:      typeof f.bio === "string" && f.bio.trim() ? sanitizeRich(f.bio) : null,
      initials: name.split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).join("").slice(0, 4),
      imageUrl: typeof f.imageUrl === "string" && f.imageUrl ? f.imageUrl : null,
    }]
  })
}

const facilitatorKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ")

/** Names on a programme's facilitators JSON, normalised for matching. */
function facilitatorKeys(v: unknown): Set<string> {
  return new Set(parseFacilitators(v).map(f => facilitatorKey(f.name)))
}

/** Profile stats for a set of programmes: count, review-weighted rating, and
 *  the top 5 by rating for the profile modal. */
function profileStats(rows: { slug: string; title: string; duration: string | null; level: string; price: number; rating: number | null; reviewCount: number | null }[]) {
  const levelLabel = (lvl: string) => lvl.charAt(0) + lvl.slice(1).toLowerCase()
  const programs: InstructorProgramStat[] = rows.map(p => ({
    slug: p.slug, title: p.title,
    meta: `${p.duration ?? "Self-Paced"} · ${levelLabel(p.level)}`,
    price: fmtPrice(p.price),
    rating: p.rating, reviewCount: p.reviewCount,
  }))
  const rated = programs.filter(p => p.rating != null && p.reviewCount != null)
  const totalReviews = rated.reduce((sum, p) => sum + (p.reviewCount ?? 0), 0)
  const avgRating = totalReviews > 0
    ? (rated.reduce((sum, p) => sum + (p.rating ?? 0) * (p.reviewCount ?? 0), 0) / totalReviews).toFixed(1)
    : null
  const top = [...programs].sort((a, b) => {
    if (a.rating == null && b.rating == null) return (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
    if (a.rating == null) return 1
    if (b.rating == null) return -1
    if (b.rating !== a.rating) return b.rating - a.rating
    return (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
  }).slice(0, 5)
  return { programmeCount: programs.length, avgRating, totalReviews, programs: top }
}

const publishedFacilitatorRows = cache(() => getPublishedProgramFacilitators())

/** The full published catalogue, fetched at most once per render.
 *
 *  React's cache() dedupes within a single render pass, which is what this
 *  page needs: the related-programmes pool and the top-up list both want the
 *  same rows. It does not cache across pages or requests, so nothing here can
 *  go stale between revalidations. */
const publishedCards = cache(() => getProgramCards({ status: "PUBLISHED" }))

/**
 * Who is previewing, when Draft Mode is on. The Draft Mode cookie alone isn't
 * trusted: it outlives a logout, so the viewer must still be an admin, or the
 * instructor who teaches this programme. Only runs in Draft Mode, so regular
 * visitors keep getting the cached static page.
 */
async function resolvePreviewer(slug: string): Promise<{ role: string; isDraft: boolean } | null> {
  const { isEnabled } = await draftMode()
  if (!isEnabled) return null
  const session = await getSession()
  if (!session || (session.role !== "ADMIN" && session.role !== "INSTRUCTOR")) return null
  const dbProg = await getProgramBySlug(slug)
  if (!dbProg) return null
  if (session.role === "INSTRUCTOR" && dbProg.instructorId !== session.sub) return null
  return { role: session.role, isDraft: dbProg.status !== "PUBLISHED" }
}

/** Wrapped in React cache(): generateMetadata and the page both resolve the
 *  same programme in one render, and this used to run every query twice. */
const resolveProgram = cache(resolveProgramUncached)

async function resolveProgramUncached(slug: string, allowDraft = false): Promise<PageProgram | null> {
  const dbProg = await getProgramBySlug(slug)
  if (!dbProg || (dbProg.status !== "PUBLISHED" && !allowDraft)) return null

  const cat = catMetaFor(dbProg.category?.name)

  // Related = same-category siblings first, topped up with other programmes so
  // the "You May Also Like" section always populates when more than one exists —
  // shuffled so it's a different random 4 on each visit, not always the same set.
  // Status is explicitly PUBLISHED-only here — getProgramCards() has no
  // default status filter, so omitting this would leak draft programmes onto
  // a public page (their cards would render but 404 on click).
  // The four lookups below only depend on dbProg, not on each other — run
  // them together instead of one round trip after another.
  const [siblingRows, fillerRows, instructorRowsAll, catalogue] = await Promise.all([
    dbProg.categoryId
      ? getProgramCards({ categoryId: dbProg.categoryId, status: "PUBLISHED" })
      : Promise.resolve([]),
    publishedCards(),
    // Unassigned programmes have no "more by" list — filtering on a null id
    // would otherwise match every other unassigned programme.
    dbProg.instructorId
      ? getProgramCards({ instructorId: dbProg.instructorId, status: "PUBLISHED" })
      : Promise.resolve([]),
    publishedFacilitatorRows(),
  ])
  // Deduped per render: this same catalogue is also needed further down, and
  // without cache() the page fetched every published programme twice.
  const relatedPool = [...siblingRows, ...fillerRows]
    .filter((p) => p.slug !== slug)
    .filter((p, i, arr) => arr.findIndex((q) => q.slug === p.slug) === i)
  const toRelated = (p: (typeof relatedPool)[number]): RelatedProgram => ({
    slug: p.slug, title: p.title, duration: p.duration ?? "Self-Paced",
    thumbnail: p.thumbnail, price: p.price, rating: p.rating,
    categoryLabel: catMetaFor(p.category?.name).label,
  })
  const related = shuffle(relatedPool).slice(0, 4).map(toRelated)

  // Other published programmes by the same instructor (real data — no synthetic
  // "instructor stats" like Udemy's review/course counts, since this app doesn't
  // track those in aggregate). Full list kept for an accurate count; only the
  // first 3 are shown as cards.
  const instructorRows = instructorRowsAll.filter((p) => p.slug !== slug)
  const moreByInstructor = instructorRows.slice(0, 3).map(toRelated)

  // Instructor profile modal — real aggregates from every published programme
  // they teach (this one included), not synthetic Udemy-style stats.
  const levelLabel = (lvl: string) => lvl.charAt(0) + lvl.slice(1).toLowerCase()
  const instructorPrograms: InstructorProgramStat[] = [dbProg, ...instructorRows].map((p) => ({
    slug:  p.slug,
    title: p.title,
    meta:  `${p.duration ?? "Self-Paced"} · ${levelLabel(p.level)}`,
    price: fmtPrice(p.price),
    rating:      p.rating,
    reviewCount: p.reviewCount,
  }))
  const ratedInstructorPrograms = instructorPrograms.filter((p) => p.rating != null && p.reviewCount != null)
  const instructorTotalReviews = ratedInstructorPrograms.reduce((sum, p) => sum + (p.reviewCount ?? 0), 0)
  const instructorAvgRating = instructorTotalReviews > 0
    ? (ratedInstructorPrograms.reduce((sum, p) => sum + (p.rating ?? 0) * (p.reviewCount ?? 0), 0) / instructorTotalReviews).toFixed(1)
    : null

  // Modal only shows the top 5 by rating (unrated programmes sort last, tied
  // ratings broken by review count) — "View more" is disabled until the
  // /programs sidebar gets a facilitator filter to link out to.
  const topInstructorPrograms = [...instructorPrograms].sort((a, b) => {
    if (a.rating == null && b.rating == null) return (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
    if (a.rating == null) return 1
    if (b.rating == null) return -1
    if (b.rating !== a.rating) return b.rating - a.rating
    return (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
  }).slice(0, 5)

  // Each facilitator's own profile: this programme plus every other published
  // programme that lists them (matched by name, since facilitators are
  // free-text entries rather than accounts).
  const facilitators: FacilitatorCard[] = parseFacilitators(dbProg.facilitators).map(f => {
    const key = facilitatorKey(f.name)
    const others = catalogue.filter(p => p.slug !== dbProg.slug && facilitatorKeys(p.facilitators).has(key))
    return { ...f, ...profileStats([dbProg, ...others]) }
  })

  return {
    facilitators,
    id:             dbProg.id,
    title:          dbProg.title,
    slug:           dbProg.slug,
    thumbnail:      dbProg.thumbnail,
    description:    dbProg.excerpt,
    price:          dbProg.price,
    level:          dbProg.level.charAt(0) + dbProg.level.slice(1).toLowerCase(),
    duration:       dbProg.duration ?? "Self-Paced",
    format:         dbProg.format,
    nextIntake:     dbProg.startDate,
    cohortSize:     dbProg.cohortSize,
    rating:         dbProg.rating,
    reviewCount:    dbProg.reviewCount,
    enrolledCount:  dbProg.enrolledCount,
    countriesCount: dbProg.countriesCount,
    overview:       dbProg.overview,
    outlineIntro:   dbProg.outlineIntro,
    entryRequirements: dbProg.entryRequirements,
    objectives:     toStrArr(dbProg.learningObjectives),
    audience:       toStrArr(dbProg.targetAudience),
    modules:        toModules(dbProg.curriculum),
    outlineCounts:  fmtLessonKinds(countLessonKinds(Array.isArray(dbProg.curriculum) ? dbProg.curriculum as ProgressChapter[] : [])),
    faqs:           toFaqs(dbProg.faqs),
    included:       toStrArr(dbProg.whatIsIncluded),
    instructor:     pickFirstFacilitator(dbProg.facilitators),
    cat,
    related,
    moreByInstructor,
    instructorProgramCount: instructorRows.length + 1, // +1 for this programme itself
    instructorPrograms: topInstructorPrograms,
    instructorAvgRating,
    instructorTotalReviews,
  }
}

// ── Static params & metadata ──────────────────────────────────────────────────

export async function generateStaticParams() {
  // Slugs only — this used to hydrate every programme in full to read one field.
  return (await getPublishedProgramLinks()).map(({ slug }) => ({ slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  // Same arguments as the page's call (for a normal visitor), so React's
  // cache() shares one resolution between metadata and the page.
  const prog = await resolveProgram(slug, false)
  if (!prog) return {}

  // The layout's title template adds " | ARPS Institute" to the tab title;
  // link previews have no template, so they get the full name here.
  const title       = `${prog.title} | ARPS Institute`
  const description = metaDescription(prog.description) ?? metaDescription(prog.overview) ?? SITE_DESCRIPTION
  const url         = `${SITE_URL}/programs/${prog.slug}`
  // Falls through to the site-wide app/opengraph-image.tsx when a programme
  // has no cover image of its own.
  const images      = prog.thumbnail ? [{ url: absoluteUrl(prog.thumbnail) }] : undefined

  return {
    title:       prog.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description, siteName: SITE_NAME, images },
    twitter:   { card: "summary_large_image", title, description, images },
  }
}

// ── Page ──────────────────────────────────────────────────────────────────────

const ProgramDetailPage = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const { slug } = await params
  const previewer = await resolvePreviewer(slug)
  const prog = await resolveProgram(slug, previewer !== null)
  if (!prog) notFound()

  const priceLabel = fmtPrice(prog.price)

  const quickFacts = [
    { label: "Duration",    value: prog.duration },
    { label: "Level",       value: prog.level },
    { label: "Format",      value: prog.format ?? "Online" },
    { label: "Language",    value: "English" },
    { label: "Certificate", value: "Verified Digital" },
    { label: "Access",      value: `${ACCESS_MONTHS} months` },
  ]

  // Course structured data — makes this page eligible for Google's course
  // rich results (provider, price and rating shown in the search snippet).
  // Rating/instructor are only emitted when the real data exists; Google
  // penalises schema that claims values the page doesn't actually show.
  const courseJsonLd: Record<string, unknown> = {
    "@context":  "https://schema.org",
    "@type":     "Course",
    name:        prog.title,
    description: metaDescription(prog.description, 300) ?? metaDescription(prog.overview, 300) ?? SITE_DESCRIPTION,
    url:         `${SITE_URL}/programs/${prog.slug}`,
    ...(prog.thumbnail && { image: absoluteUrl(prog.thumbnail) }),
    provider: {
      "@type": "EducationalOrganization",
      name:    SITE_NAME,
      url:     SITE_URL,
    },
    ...(prog.instructor.name && {
      instructor: {
        "@type": "Person",
        name:    prog.instructor.name,
        ...(prog.instructor.title && { jobTitle: prog.instructor.title }),
      },
    }),
    ...(prog.rating != null && prog.reviewCount != null && prog.reviewCount > 0 && {
      aggregateRating: {
        "@type":      "AggregateRating",
        ratingValue:  prog.rating,
        reviewCount:  prog.reviewCount,
        bestRating:   5,
        worstRating:  1,
      },
    }),
    offers: {
      "@type":        "Offer",
      price:          prog.price,
      priceCurrency:  "USD",
      availability:   "https://schema.org/InStock",
      url:            `${SITE_URL}/programs/${prog.slug}`,
    },
    hasCourseInstance: {
      "@type":        "CourseInstance",
      courseMode:     prog.format ?? "Online",
      ...(prog.duration && { courseWorkload: prog.duration }),
    },
  }

  return (
    <div className="w-full overflow-x-clip">
      {previewer ? (
        <div className="sticky top-17 z-40">
          <PreviewBanner slug={prog.slug} role={previewer.role} current="public" isDraft={previewer.isDraft} />
        </div>
      ) : (
        // Staff who open the live page directly (e.g. from the Programs menu)
        // get a way into the preview too. Checked in the browser, so the page
        // stays cached and static for everyone else.
        <div className="sticky top-17 z-40">
          <StaffViewBar slug={prog.slug} />
        </div>
      )}
      <JsonLd data={courseJsonLd} />
      <div className="w-full max-w-[1240px] mx-auto px-7 max-[760px]:px-5 grid grid-cols-1 min-[901px]:grid-cols-[minmax(0,1fr)_minmax(320px,372px)] min-[901px]:gap-x-14 items-start">

        {/* ════ HERO — text column ════ */}
        <div className="relative min-[901px]:col-start-1 min-[901px]:row-start-1 text-white pt-14 pb-14 max-[760px]:pt-9 max-[760px]:pb-11">
          {/* full-bleed dark background, this column only */}
          <div className="absolute inset-y-0 -left-[100vw] -right-[100vw] bg-[#0A3D6B] -z-10" aria-hidden />

          <div className="relative">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/12 border border-white/18 font-body text-[11px] tracking-[0.14em] uppercase text-[#BFE0D6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3FBE9C]" />
              {prog.cat.label}
            </div>

            <h1 className="font-heading font-medium text-[clamp(34px,4.2vw,56px)] leading-[1.06] tracking-[-0.02em] mt-5.5 max-w-[16em] text-pretty">
              {prog.title}
            </h1>

            <p className="mt-5 max-w-[34em] font-body text-[17px] leading-[1.6] text-[#C6D6E6] text-pretty">
              {prog.description}
            </p>

            {(prog.rating != null || prog.enrolledCount != null || prog.countriesCount != null) && (
              <div className="flex flex-wrap gap-y-5 items-start mt-10">
                {prog.rating != null && (
                  <div className="pr-7">
                    <div className="flex items-center gap-2">
                      <span className="text-[#F0B429] text-[15px] tracking-[2px]">★★★★★</span>
                      <span className="font-heading text-[20px] leading-none">{prog.rating}</span>
                    </div>
                    {prog.reviewCount != null && (
                      <div className="mt-1.5 font-body text-[12.5px] text-[#9FB6CC]">
                        from {prog.reviewCount.toLocaleString()} participant reviews
                      </div>
                    )}
                  </div>
                )}
                {prog.enrolledCount != null && (
                  <div className="px-7 border-l border-white/16 max-[980px]:pl-0 max-[980px]:pr-7 max-[980px]:border-l-0">
                    <div className="font-heading text-[20px] leading-none">{prog.enrolledCount.toLocaleString()}+</div>
                    <div className="mt-1.5 font-body text-[11px] tracking-[0.14em] uppercase text-[#9FB6CC]">Enrolled to date</div>
                  </div>
                )}
                {prog.countriesCount != null && (
                  <div className="px-7 border-l border-white/16 max-[980px]:pl-0 max-[980px]:pr-7 max-[980px]:border-l-0">
                    <div className="font-heading text-[20px] leading-none">{prog.countriesCount}+</div>
                    <div className="mt-1.5 font-body text-[11px] tracking-[0.14em] uppercase text-[#9FB6CC]">Countries</div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-11 grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] border-t border-white/16">
              {quickFacts.map((f, i) => (
                <div key={f.label} className={`pt-4.5 pr-5 ${i > 0 ? "border-l border-white/14 pl-5 max-[760px]:pl-0 max-[760px]:pr-3 max-[760px]:border-l-0" : ""}`}>
                  <div className="font-body text-[10.5px] tracking-[0.16em] uppercase text-[#8FA9C2]">{f.label}</div>
                  <div className="mt-1.5 font-heading text-[17px]">{f.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ════ RAIL — spans hero + main via CSS grid row-span, so it overlaps
              the hero's bottom edge regardless of how tall the hero renders
              (title length varies per programme — a fixed pixel offset would
              only work for one specific height). Sticky within that span. ════ */}
        <div className="min-[901px]:col-start-2 min-[901px]:row-start-1 min-[901px]:row-span-2 min-[901px]:sticky min-[901px]:top-22 pt-6 pb-10 max-[760px]:pb-7">
          <PurchaseCard prog={prog} />

          <div className="mt-4 bg-[#0B2239] rounded-[4px] px-6 py-5.5 text-white flex gap-4 items-start">
            <div className="w-8.5 h-8.5 rounded-full border border-[#F0B429]/50 text-[#F0B429] flex items-center justify-center text-[15px] shrink-0">♛</div>
            <div>
              <div className="font-heading text-[16px]">ARPS Institute Certificate</div>
              <div className="mt-1.5 font-body text-[13px] leading-[1.5] text-[#A9BACB]">
                Upon completion you will receive a digitally signed, QR-verified certificate – shareable on LinkedIn and recognized globally.
              </div>
            </div>
          </div>
        </div>

        {/* ════ MAIN CONTENT ════ */}
        <div className="min-[901px]:col-start-1 min-[901px]:row-start-2 max-w-[44em] pt-18 pb-22 max-[760px]:pt-11 max-[760px]:pb-14">

          {(prog.overview || prog.objectives.length > 0) && (
            <section>
              <Kicker>Overview</Kicker>
              <div className="mt-3.5 mb-4.5"><SectionHeading>What You Will Learn</SectionHeading></div>
              {prog.overview && (
                <RichText value={prog.overview} className="font-body text-[16.5px] leading-[1.68] text-[#3E4A59] text-pretty" />
              )}
              {prog.objectives.length > 0 && (
                <div className="grid gap-px mt-7.5 bg-[#EAE5DC] border-y border-[#EAE5DC]">
                  {prog.objectives.map((obj) => (
                    <div key={obj} className="bg-[#FFFDFA] py-4 flex gap-3.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-[#E8F5F0] text-[#128C6E] text-[11px] flex items-center justify-center shrink-0 mt-0.5">✓</span>
                      <span className="font-body text-[15.5px] leading-[1.55] text-[#2A3441]">{obj}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {prog.audience.length > 0 && (
            <section className="mt-16">
              <Kicker>Who this program is for</Kicker>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3 mt-5">
                {prog.audience.map((a) => (
                  <div key={a} className="bg-[#FAF6EF] border border-[#EFE9DE] rounded-[3px] px-5 py-4.5 font-body text-[15px] leading-[1.5] text-[#2A3441]">
                    {a}
                  </div>
                ))}
              </div>
            </section>
          )}

          {prog.included.length > 0 && (
            <section className="mt-16">
              <Kicker>Included</Kicker>
              <div className="mt-3.5 mb-5.5"><SectionHeading>This Program Includes</SectionHeading></div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-x-8 gap-y-3.5">
                {prog.included.map((item) => (
                  <div key={item} className="flex gap-3 items-start">
                    <span className="text-[#128C6E] text-[13px] mt-0.75 shrink-0">◆</span>
                    <span className="font-body text-[15px] leading-[1.55] text-[#2A3441]">{item}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {prog.modules.length > 0 && (
            <section className="mt-18 pt-14 border-t border-[#EAE5DC] max-[760px]:mt-12 max-[760px]:pt-10">
              <Kicker>Curriculum</Kicker>
              <div className="flex flex-wrap items-baseline justify-between gap-3 mt-3.5">
                <SectionHeading>Program Outline</SectionHeading>
                <div className="font-body text-[13px] text-[#6B7684] tracking-[0.02em]">
                  {prog.modules.length} {prog.modules.length === 1 ? "module" : "modules"}
                  {prog.outlineCounts && <> · {prog.outlineCounts}</>}
                  {" "}· {prog.duration}
                </div>
              </div>
              {prog.outlineIntro?.trim() ? (
                <RichText value={prog.outlineIntro} className="mt-4 max-w-[40em] font-body text-[16px] leading-[1.66] text-[#3E4A59] text-pretty" />
              ) : (
                <p className="mt-4 max-w-[40em] font-body text-[16px] leading-[1.66] text-[#3E4A59] text-pretty">
                  The program is structured across {prog.modules.length} {prog.modules.length === 1 ? "module" : "modules"}, each covering one stage of learning.
                </p>
              )}
              <CurriculumAccordion modules={prog.modules} />
            </section>
          )}

          {prog.facilitators.length > 0 && (
            <section className="mt-18 pt-14 border-t border-[#EAE5DC] max-[760px]:mt-12 max-[760px]:pt-10">
              <Kicker>{prog.facilitators.length === 1 ? "Program facilitator" : "Program facilitators"}</Kicker>
              <div className="mt-3.5 mb-7">
                <SectionHeading>{prog.facilitators.length === 1 ? "Meet Your Instructor" : "Meet Your Instructors"}</SectionHeading>
              </div>

              {/* Two per row from small screens up; one per row on phones. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
                {prog.facilitators.map(f => (
                  <div key={f.name} className="flex gap-5 items-start min-w-0">
                    {f.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- facilitator photos come from arbitrary hosts
                      <img src={f.imageUrl} alt="" className="w-19 h-19 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-19 h-19 rounded-full bg-[#0B2239] text-white flex items-center justify-center font-heading text-[20px] tracking-[0.04em] shrink-0" aria-hidden>
                        {f.initials}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-heading text-[22px] leading-tight text-[#0B2239]">{f.name}</div>
                      {f.title && (
                        <div className="mt-1.25 font-body text-[11px] leading-[1.5] tracking-[0.16em] uppercase text-[#0B6FC4]">{f.title}</div>
                      )}
                      <div className="mt-2.5 font-body text-[14.5px] text-[#6B7684]">
                        {f.programmeCount} {f.programmeCount === 1 ? "programme" : "programmes"} on ARPS Institute · {prog.cat.label}
                      </div>
                      <div className="mt-3">
                        <InstructorProfileModal
                          name={f.name}
                          title={f.title}
                          categoryLabel={prog.cat.label}
                          initials={f.initials}
                          bio={f.bio}
                          avgRating={f.avgRating}
                          totalReviews={f.totalReviews}
                          programmeCount={f.programmeCount}
                          programs={f.programs}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* "More by" is tied to the single assigned instructor's account,
                  so it only reads correctly when there's one facilitator. */}
              {prog.facilitators.length === 1 && prog.moreByInstructor.length > 0 && (
                <>
                  <div className="mt-9 font-body text-[11px] tracking-[0.16em] uppercase text-[#5A6675]">
                    More by {prog.facilitators[0].name}
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4.5 mt-4">
                    {prog.moreByInstructor.map((r) => <ProgramMiniCard key={r.slug} program={r} />)}
                  </div>
                </>
              )}
            </section>
          )}

          {prog.faqs.length > 0 && (
            <section className="mt-18 pt-14 border-t border-[#EAE5DC] max-[760px]:mt-12 max-[760px]:pt-10">
              <Kicker>FAQs</Kicker>
              <div className="mt-3.5 mb-5"><SectionHeading>Frequently Asked Questions</SectionHeading></div>
              <FaqAccordion faqs={prog.faqs} />
            </section>
          )}
        </div>
      </div>

      {/* ════ MOBILE STICKY ENROL BAR ════ */}
      <div className="hidden max-[900px]:flex fixed bottom-0 left-0 right-0 z-40 bg-[#0B2239] border-t border-white/10 px-5 py-3.5 items-center justify-between gap-4 shadow-[0_-8px_30px_rgba(0,0,0,0.3)]">
        <div>
          <div className="font-heading text-[20px] leading-none text-white">{priceLabel}</div>
        </div>
        <EnrollCTA
          programSlug={prog.slug}
          className="h-11 px-6 rounded-[3px] bg-[#0B6FC4] hover:bg-[#0A5CA5] text-white font-body text-[13px] font-semibold tracking-[0.14em] uppercase transition-colors duration-200 shrink-0"
          staffNote={false}
        >
          Enroll Now
        </EnrollCTA>
      </div>

      {/* ════ YOU MAY ALSO LIKE ════ */}
      {prog.related.length > 0 && (
        <section className="w-full bg-[#EDF2FB] border-t border-[#E1E8F4]">
          <div className="w-full max-w-[1240px] mx-auto px-7 max-[760px]:px-5 pt-16 pb-18 max-[760px]:pt-12 max-[760px]:pb-13">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-body text-[10.5px] tracking-[0.18em] uppercase text-[#0B6FC4]">Programs</div>
                <h2 className="font-heading font-medium text-[34px] tracking-[-0.015em] mt-3 text-[#0B2239]">You May Also Like</h2>
              </div>
              <Link href="/programs" className="font-body text-[11px] tracking-[0.16em] uppercase text-[#0B6FC4] hover:text-[#0A3D6B] transition-colors duration-200">
                Browse all programs →
              </Link>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5 mt-8">
              {prog.related.map((r) => <ProgramMiniCard key={r.slug} program={r} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

export default withLayout(ProgramDetailPage)
