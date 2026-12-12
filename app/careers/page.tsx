"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronRight, SlidersHorizontal } from "lucide-react"
import withLayout from "@/hooks/useLayout"
import PageHero from "@/components/sections/PageHero"
import ShareJob from "@/components/careers/ShareJob"
import FilterAccordion from "@/components/listing/FilterAccordion"
import { pageWindow } from "@/lib/listing"

// ── Types ────────────────────────────────────────────────────────────────────

type CareerType      = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERNSHIP" | "TEMPORARY" | "VOLUNTEER"
type ExperienceLevel = "ENTRY" | "JUNIOR" | "MID" | "SENIOR" | "LEAD" | "EXECUTIVE"

type PublicCareer = {
  id:              string
  title:           string
  slug:            string
  department:      string
  type:            CareerType
  experienceLevel: ExperienceLevel
  location:        string
  remote:          boolean
  salaryMin:       number | null
  salaryMax:       number | null
  currency:        string
  description:     string
  applyEmail:      string | null
  closingDate:     string | null
  createdAt:       string
}

const TYPE_LABEL: Record<CareerType, string> = {
  FULL_TIME:  "Full-time",
  PART_TIME:  "Part-time",
  CONTRACT:   "Contract",
  INTERNSHIP: "Internship",
  TEMPORARY:  "Temporary",
  VOLUNTEER:  "Volunteer",
}

const LEVEL_LABEL: Record<ExperienceLevel, string> = {
  ENTRY:     "Entry",
  JUNIOR:    "Junior",
  MID:       "Mid-Level",
  SENIOR:    "Senior",
  LEAD:      "Lead",
  EXECUTIVE: "Executive",
}

// ── Accordion ────────────────────────────────────────────────────────────────

// ── Helpers ──────────────────────────────────────────────────────────────────

// ── Page ─────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20

const CareersPage = () => {
  const [careers, setCareers] = React.useState<PublicCareer[]>([])
  const [loading, setLoading] = React.useState(true)

  // Accordion checkbox filters
  const [departmentFilter, setDepartmentFilter] = React.useState<string[]>([])
  const [experienceFilter, setExperienceFilter] = React.useState<string[]>([])
  const [typeFilter,       setTypeFilter]       = React.useState<string[]>([])
  const [locationFilter,   setLocationFilter]   = React.useState<string[]>([])

  const [page, setPage] = React.useState(1)
  const [filtersOpen, setFiltersOpen] = React.useState(false)

  React.useEffect(() => {
    fetch("/api/careers/public")
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => setCareers(d.careers ?? []))
      .catch(() => setCareers([]))
      .finally(() => setLoading(false))
  }, [])

  function toggleIn<T extends string>(arr: T[], value: T): T[] {
    return arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value]
  }

  // Derive unique department + location options from the loaded data
  const departments = React.useMemo(
    () => Array.from(new Set(careers.map(c => c.department).filter(Boolean))).sort(),
    [careers]
  )
  const locations = React.useMemo(
    () => Array.from(new Set(careers.map(c => c.location).filter(Boolean))).sort(),
    [careers]
  )

  function passesFilters(c: PublicCareer): boolean {
    return (departmentFilter.length === 0 || departmentFilter.includes(c.department))
      && (experienceFilter.length === 0 || experienceFilter.includes(c.experienceLevel))
      && (typeFilter.length === 0       || typeFilter.includes(c.type))
      && (locationFilter.length === 0   || locationFilter.includes(c.location))
  }

  const filtered   = careers.filter(passesFilters)
  const total      = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const startIdx   = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endIdx     = Math.min(page * PAGE_SIZE, total)

  // Reset to page 1 when any filter changes
  React.useEffect(() => { setPage(1) }, [
    departmentFilter, experienceFilter, typeFilter, locationFilter,
  ])

  const window = pageWindow(page, totalPages)

  return (
    <>
      {/* Hero */}
       <PageHero
                             tagline="Join the team"
                             captionTextOne="Open "
                             highlightText="Roles"
                             captionTextTwo="at ARPS Institute"
                             description="Help us build the future of research and learning. Browse current openings and apply directly."
                             pageType="careers"
                             imageUrl="/images/about-arps.webp"
                           />
                 
      
      {/* Body — sidebar + cards */}
      <section className="bg-white px-4 sm:px-6 md:px-10 lg:px-16 pb-12 sm:pb-14 md:pb-16 w-full mt-8 sm:mt-10">
        <div className="max-w-350 mx-auto flex flex-col lg:flex-row gap-6 sm:gap-7 md:gap-8">

          {/* Left sidebar — w-100 */}
          <aside className="lg:w-100 shrink-0">
            <div className="bg-white p-4 sm:p-5 lg:sticky lg:top-32">
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(o => !o)}
                  aria-expanded={filtersOpen}
                  aria-controls="careers-filter-options"
                  aria-label={filtersOpen ? "Hide filters" : "Show filters"}
                  className="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded border border-[#0474C4]/25 text-[#0474C4] hover:bg-[#0474C4]/8 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-90" : ""}`} />
                </button>
                <h3 className="font-heading text-[1rem] tracking-[-0.005em] font-semibold text-[#0474C4]">
                  Search filters
                </h3>
              </div>

              <div
                id="careers-filter-options"
                className={`flex-col ${filtersOpen ? "flex" : "hidden"} sm:flex`}
              >
                <FilterAccordion
                  title="Department"
                  options={departments.map(d => ({ id: d, label: d }))}
                  selected={departmentFilter}
                  onToggle={(id) => setDepartmentFilter(toggleIn(departmentFilter, id))}
                />
                <FilterAccordion
                  title="Experience"
                  options={Object.entries(LEVEL_LABEL).map(([id, label]) => ({ id, label }))}
                  selected={experienceFilter}
                  onToggle={(id) => setExperienceFilter(toggleIn(experienceFilter, id))}
                />
                <FilterAccordion
                  title="Type"
                  options={Object.entries(TYPE_LABEL).map(([id, label]) => ({ id, label }))}
                  selected={typeFilter}
                  onToggle={(id) => setTypeFilter(toggleIn(typeFilter, id))}
                />
                <FilterAccordion
                  title="Location"
                  options={locations.map(l => ({ id: l, label: l }))}
                  selected={locationFilter}
                  onToggle={(id) => setLocationFilter(toggleIn(locationFilter, id))}
                />
              </div>
            </div>
          </aside>

          {/* Right — cards list */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="flex flex-col gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="bg-white  h-24 animate-pulse" />
                ))}
              </div>
            ) : paginated.length === 0 ? (
              <div className="bg-white p-6 sm:p-8 md:p-10 text-center flex flex-col gap-2 items-center justify-center w-full h-full">
                <p className="font-heading text-[0.9375rem] sm:text-[1rem] font-semibold text-ink mb-1.5">
                  {careers.length === 0 ? "No open roles right now" : "No roles match your search"}
                </p>
                <p className="font-body text-[0.75rem] sm:text-[0.8125rem] text-slate-500">
                  Try adjusting your search or clearing some filters.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {paginated.map(c => (
                  <div
                    key={c.id}
                    className="bg-white border border-[#0474C4]/22 rounded hover:border-[#0474C4]/55 transition-all px-4 sm:px-5 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4"
                  >
                    {/* Left — job title + department | location */}
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-heading text-[0.9375rem] sm:text-[1rem] tracking-[-0.005em] leading-[1.3] font-medium text-ink mb-1 truncate">
                        {c.title}
                      </h3>
                      <p className="font-body text-[0.75rem] sm:text-[0.8125rem] text-slate-500 truncate">
                        {c.department} <span className="text-slate-300 mx-1.5">|</span> {c.location}
                      </p>
                    </div>

                    {/* Right — Share, and Apply → single career page */}
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      <ShareJob
                        slug={c.slug}
                        title={c.title}
                        className="border-[#0474C4]/30 text-[#0474C4] hover:border-[#0474C4] hover:bg-[#0474C4]/8"
                      />
                      <Link
                        href={`/careers/${c.slug}`}
                        className="inline-flex items-center justify-center gap-1 font-body text-[0.75rem] sm:text-[0.8125rem] tracking-[0.02em] font-medium px-4 py-2 rounded border border-[#0474C4] bg-[#0474C4] text-white hover:bg-[#06457f] hover:border-[#06457f] transition-colors"
                      >
                        Apply
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pagination footer — Showing X-Y of N jobs + windowed pagination */}
            {!loading && paginated.length > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-6">
                <p className="font-body text-[0.75rem] sm:text-[0.8125rem] text-slate-500">
                  Showing <span className="font-medium text-ink">{startIdx}-{endIdx}</span>{" "}
                  of <span className="font-medium text-ink">{total}</span> {total === 1 ? "job" : "jobs"}
                </p>

                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center gap-1 w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className="font-body text-[0.6875rem] sm:text-[0.75rem] tracking-[0.05em] uppercase font-medium px-2.5 sm:px-3 py-1.5 rounded border border-[#0474C4]/20 text-slate-500 hover:border-[#0474C4] hover:text-[#0474C4] disabled:opacity-40 disabled:hover:border-[#0474C4]/20 disabled:hover:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Prev
                    </button>
                    {window.map((p, i) =>
                      p === "…" ? (
                        <span key={`ellipsis-${i}`} className="font-body text-[0.75rem] sm:text-[0.8125rem] text-slate-400 px-1.5 sm:px-2">…</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPage(p)}
                          className={`min-w-7 sm:min-w-8 h-7 sm:h-8 px-1.5 sm:px-2 rounded font-body text-[0.75rem] sm:text-[0.8125rem] font-medium cursor-pointer transition-colors ${
                            p === page
                              ? "bg-[#0474C4] text-white"
                              : "border border-[#0474C4]/20 text-slate-500 hover:border-[#0474C4] hover:text-[#0474C4]"
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      disabled={page === totalPages}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      className="font-body text-[0.6875rem] sm:text-[0.75rem] tracking-[0.05em] uppercase font-medium px-2.5 sm:px-3 py-1.5 rounded border border-[#0474C4]/20 text-slate-500 hover:border-[#0474C4] hover:text-[#0474C4] disabled:opacity-40 disabled:hover:border-[#0474C4]/20 disabled:hover:text-slate-500 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}

export default withLayout(CareersPage)
