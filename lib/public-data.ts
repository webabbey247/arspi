import "server-only"
import { unstable_cache } from "next/cache"
import { parseDuration } from "@/lib/program-duration"
import { hoursFromMinutes } from "@/lib/lesson-duration"
import { getProgramsForListing, PROGRAMS_PUBLIC_TAG, type CourseLevel } from "@/services/program.service"
import { getWorkshops } from "@/services/workshop.service"
import { computeDurationHours, normalizeFacilitators } from "@/lib/workshop-helpers"
import { getInsightsForListing, INSIGHTS_PUBLIC_TAG, type InsightListingRow } from "@/services/insight.service"
import { OFFICES_PUBLIC_TAG, PUBLIC_REVALIDATE_SECONDS, SITE_SETTINGS_TAG, TEAM_PUBLIC_TAG, WORKSHOPS_PUBLIC_TAG } from "@/lib/public-cache"
import { getGlobalOffices } from "@/services/global-office.service"
import { getContactDetails } from "@/services/site-settings.service"
import { getPublicTeamData } from "@/services/team.service"
import { sanitizeHtml } from "@/lib/sanitize"
import { getProjectsForListing, PROJECTS_PUBLIC_TAG } from "@/services/project.service"
import { fmtProjectPeriod, PROJECT_STORY, STORY_EXCERPT_MAX } from "@/lib/project-story"
import { htmlToText, clipText } from "@/lib/html-text"

/**
 * The cached payloads behind the public listing APIs, shared by the routes
 * (/api/programs/public, /api/workshops/public, /api/insights/public) and the
 * server-rendered pages. Both paths hit the same cache entries, and every admin
 * write clears them through the tags.
 */

// ── Programmes ───────────────────────────────────────────────────────────────

export type ProgramListingFilters = { level?: CourseLevel; featured?: boolean; categoryId?: string }

/** 60s revalidate; invalidated on programme, category or lookup changes. */
export const getPublicProgramsPayload = unstable_cache(
  async (filters: ProgramListingFilters) => {
    const programs = await getProgramsForListing(filters)
    return programs.map(p => ({
      id:          p.id,
      title:       p.title,
      slug:        p.slug,
      excerpt:     p.excerpt,
      thumbnail:   p.thumbnail,
      price:       p.price,
      pricing:     p.pricing,
      paymentType: p.paymentType,
      level:       p.level,
      featured:    p.featured,
      tagline:     p.tagline,
      duration:    p.duration,
      weeks:       Number(parseDuration(p.duration).weeks) || null,
      totalHours:  hoursFromMinutes(p.contentMinutes ?? 0),
      format:      p.format,
      startDate:   p.startDate,
      endDate:     p.endDate,
      rating:      p.rating,
      reviewCount: p.reviewCount,
      enrolled:    p._count.enrollments,
      createdAt:   p.createdAt.toISOString(),
      category:    p.category,
      instructor:  {
        name: p.instructor
          ? [p.instructor.profile?.firstName, p.instructor.profile?.lastName].filter(Boolean).join(" ") || "ARPS Institute"
          : "ARPS Institute",
      },
      programLevel:   p.programLevel,
      programFormat:  p.programFormat,
      programPricing: p.programPricing,
    }))
  },
  ["programs:public:v2"], // v2: adds weeks + totalHours
  { tags: [PROGRAMS_PUBLIC_TAG], revalidate: 60 },
)

// ── Workshops ────────────────────────────────────────────────────────────────

/** Every published workshop, shaped for the public pages. Cleared on any
 *  workshop write — the home page and every public footer ask for it. */
export const getPublicWorkshopsPayload = unstable_cache(async () => {
  const workshops = await getWorkshops({ published: true })
  return workshops.map(w => ({
    id:          w.id,
    title:       w.title,
    slug:        w.slug,
    // Sanitised once here (and cached) rather than in every visitor's browser.
    description: sanitizeHtml(w.description),
    type:        w.type,
    category:    w.category,
    fee:         w.fee,
    featured:    w.featured,
    date:           w.date ? w.date.toISOString() : null,
    startTime:      w.startTime,
    endTime:        w.endTime,
    timezone:       w.timezone,
    duration:       computeDurationHours(w.startTime, w.endTime),
    level:          w.level,
    facilitator:    w.facilitator,
    facilitators:   normalizeFacilitators(w.facilitators),
    medium:         w.medium,
    onlinePlatform: w.onlinePlatform,
    // onlineLink is deliberately omitted: for a paid workshop it's what
    // people pay for. Confirmed registrants get it in their email.
    venueAddress:   w.venueAddress,
    venueCity:      w.venueCity,
    venueState:     w.venueState,
    venueCountry:   w.venueCountry,
    capacity:       w.capacity,
    registered:     w._count?.registrations ?? 0,
    coverImage:     w.coverImage,
  }))
}, ["workshops-public"], { tags: [WORKSHOPS_PUBLIC_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS })

type PublicWorkshopRow = Awaited<ReturnType<typeof getPublicWorkshopsPayload>>[number]

/** `upcoming`: today onwards, soonest first; otherwise newest first. */
export function selectWorkshops(
  all: PublicWorkshopRow[],
  { sort, limit = 50 }: { sort?: string | null; limit?: number } = {},
): PublicWorkshopRow[] {
  let rows = all
  if (sort === "upcoming") {
    const now = Date.now()
    rows = all
      .filter(w => w.date && new Date(w.date).getTime() >= now - 86_400_000)
      .sort((a, b) => new Date(a.date!).getTime() - new Date(b.date!).getTime())
  }
  return rows.slice(0, Math.min(Math.max(limit, 1), 50))
}

// ── Insights ─────────────────────────────────────────────────────────────────

function toInitials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("")
}

function formatInsightDate(publishedAt: Date | null, createdAt: Date) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" })
    .format(publishedAt ?? createdAt)
}

function toPublicInsight(insight: InsightListingRow) {
  const authorName = insight.author?.name ?? "ARPS Institute"
  return {
    id:             insight.id,
    title:          insight.title,
    slug:           insight.slug,
    excerpt:        insight.excerpt,
    featured:       insight.featured,
    readTime:       insight.readTime || "5 min read",
    author:         authorName,
    authorInitials: toInitials(authorName),
    category:       insight.category?.name ?? "Uncategorized",
    date:           formatInsightDate(insight.publishedAt, insight.createdAt),
    publishedAt:    insight.publishedAt ? insight.publishedAt.toISOString() : null,
    coverImage:     insight.coverImage,
  }
}

/** 60s revalidate; invalidated on insight changes. */
export const getPublicInsightsPayload = unstable_cache(
  async (filters: { featured?: boolean; categorySlug?: string }) => {
    const rows = await getInsightsForListing({ published: true, ...filters })
    return rows.map(toPublicInsight)
  },
  ["insights:public:v1"],
  { tags: [INSIGHTS_PUBLIC_TAG], revalidate: 60 },
)

// ── Programme lookups ────────────────────────────────────────────────────────

// ── Contact page ─────────────────────────────────────────────────────────────

/** Active offices, as the Contact page and /api/global-offices/public show
 *  them. Cleared on every office write, so admin edits appear straight away
 *  even though the Contact page itself is built ahead of time. */
export const getPublicGlobalOffices = unstable_cache(async () => {
  const offices = await getGlobalOffices({ activeOnly: true })
  return offices.map(o => ({
    id:           o.id,
    city:         o.city,
    country:      o.country,
    region:       o.region,
    addressLine1: o.addressLine1,
    addressLine2: o.addressLine2,
    postalCode:   o.postalCode,
    phone:        o.phone,
    email:        o.email,
    secondaryEmail: o.secondaryEmail,
    mapUrl:       o.mapUrl,
    coverImage:   o.coverImage,
    isMain:       o.isMain,
  }))
}, ["offices-public-v3"], { tags: [OFFICES_PUBLIC_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS })

/** The email and phone under "Contact details"; cleared when an admin saves them. */
export const getPublicContactDetails = unstable_cache(() => getContactDetails(), ["contact-details-v1"], {
  tags: [SITE_SETTINGS_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS,
})

// ── Consulting page ──────────────────────────────────────────────────────────

/** "Selected engagements": the projects switched on for the Consulting page,
 *  in Research Projects order, with their story as plain text. Cleared on
 *  every project write. */
export const getPublicCaseStudies = unstable_cache(async () => {
  const projects = await getProjectsForListing({ showOnConsulting: true })
  return projects.map(p => ({
    slug:    p.slug,
    title:   p.title,
    client:  p.client,
    active:  p.status === "ACTIVE",
    period:  fmtProjectPeriod(p.startDate, p.endDate),
    service: p.services[0]?.name ?? null,
    // The admin's excerpt, else the start of the full section; clipped either
    // way, so an excerpt saved under an older, longer limit still fits.
    story:   PROJECT_STORY.map(({ key, excerpt, label }) => ({
      label, text: clipText(p[excerpt] || htmlToText(p[key]), STORY_EXCERPT_MAX),
    })),
  }))
}, ["case-studies-v5"], { tags: [PROJECTS_PUBLIC_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS })

// ── Team ─────────────────────────────────────────────────────────────────────

/** Every team category with its members, in page order: the Team page (via
 *  /api/team/public) and the About page's leadership cards. Cleared on any
 *  team member or category write. */
export const getPublicTeam = unstable_cache(() => getPublicTeamData(), ["team-public-v2"], {
  tags: [TEAM_PUBLIC_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS,
})
