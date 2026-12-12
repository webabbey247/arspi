"use client";

import * as React from "react";
import withLayout from "@/hooks/useLayout";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarHeart, Search, SlidersHorizontal, X } from "lucide-react";
import { fmtTotalHours, fmtWeeks } from "@/lib/program-duration";
import {
  getPrograms,
  type PublicProgram,
} from "@/services/public-program.service";
import PageHero from "@/components/sections/PageHero";
import FilterAccordion from "@/components/listing/FilterAccordion"
import { pageWindow, toggleIn } from "@/lib/listing"

const PAGE_SIZE = 20;

// ── Filter accordion (matches careers/workshops pattern) ──────────────────────

// ── Pagination helper ─────────────────────────────────────────────────────────

// ── Search ────────────────────────────────────────────────────────────────────

/** Lower-cases and strips accents, so "Pédagogie" matches "pedagogie". */
function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

/** Every word typed must appear somewhere in the programme's title, summary,
 *  tagline, category or facilitator — in any order. */
function matchesSearch(p: PublicProgram, terms: string[]): boolean {
  if (terms.length === 0) return true
  const haystack = fold([p.title, p.excerpt, p.tagline, p.category?.name, p.instructor.name].filter(Boolean).join(" "))
  return terms.every(t => haystack.includes(t))
}

/** Reads ?q= from the address bar once. Kept in its own Suspense boundary so
 *  the cached catalogue still renders on the server. */
function SearchFromUrl({ onFound }: { onFound: (q: string) => void }) {
  const q = useSearchParams().get("q")
  React.useEffect(() => { if (q) onFound(q) }, [q, onFound])
  return null
}

// ── Page ─────────────────────────────────────────────────────────────────────

const PRICE_BUCKETS = [
  { id: "free", label: "Free" },
  { id: "paid", label: "Paid" },
] as const

const priceBucket = (p: PublicProgram) => (p.price > 0 ? "paid" : "free")

/** The editor's Level field: the same value the cards and programme pages show. */
const LEVELS = [
  { id: "BEGINNER",     label: "Beginner" },
  { id: "INTERMEDIATE", label: "Intermediate" },
  { id: "ADVANCED",     label: "Advanced" },
] as const

/** Catalogue data the server page already loaded; null means fetch it here. */
export type ProgramsInitialData = {
  programs: PublicProgram[]
} | null

const ProgramsPage = ({ initial }: { initial?: ProgramsInitialData }) => {
  const [programs, setPrograms] = React.useState<PublicProgram[]>(initial?.programs ?? []);
  const [loading, setLoading]   = React.useState(!initial);
  const [page, setPage]         = React.useState(1);
  const [filtersOpen, setFiltersOpen] = React.useState(false);

  const [needsFetch] = React.useState(!initial)

  // Filter state — store ids for managed lookups
  const [categoryFilter, setCategoryFilter] = React.useState<string[]>([])
  const [priceFilter,    setPriceFilter]    = React.useState<string[]>([])
  const [levelFilter,    setLevelFilter]    = React.useState<string[]>([])
  const [query,          setQuery]          = React.useState("")

  const terms = React.useMemo(() => fold(query).split(/\s+/).filter(Boolean), [query])

  // Keep ?q= in the address bar so a search can be shared or bookmarked.
  // replaceState: typing shouldn't fill the back button with every letter.
  React.useEffect(() => {
    const url = new URL(window.location.href)
    const q = query.trim()
    if ((url.searchParams.get("q") ?? "") === q) return
    if (q) url.searchParams.set("q", q)
    else url.searchParams.delete("q")
    window.history.replaceState(window.history.state, "", url)
  }, [query])

  React.useEffect(() => {
    if (!needsFetch) return;
    setLoading(true);
    getPrograms().then(setPrograms).catch(() => setPrograms([])).finally(() => setLoading(false));
  }, [needsFetch]);

  // Programmes matching the search box. Filter counts come from these, so
  // each count is what you'd get by ticking that box.
  const searched = React.useMemo(() => programs.filter(p => matchesSearch(p, terms)), [programs, terms]);

  // Derived filter options with counts. A ticked option stays listed even
  // when the search leaves it empty, so it can still be unticked.
  const categories = React.useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const p of programs) {
      if (p.category && !counts.has(p.category.id)) counts.set(p.category.id, { label: p.category.name, count: 0 });
    }
    for (const p of searched) {
      if (p.category) counts.get(p.category.id)!.count++;
    }
    return Array.from(counts.entries())
      .filter(([id, { count }]) => count > 0 || categoryFilter.includes(id))
      .map(([id, { label, count }]) => ({ id, label, count }));
  }, [programs, searched, categoryFilter]);

  // From each programme's own Level (not the old level tag, which most
  // programmes don't have and some contradict), so the counts add up to the
  // total. Levels with no programmes are hidden.
  const levelOptions = React.useMemo(
    () => LEVELS
      .map(l => ({ id: l.id, label: l.label, count: searched.filter(p => p.level === l.id).length }))
      .filter(o => o.count > 0 || levelFilter.includes(o.id)),
    [searched, levelFilter],
  );

  // Free / Paid from each programme's actual price, not the hand-set pricing
  // tag (which can disagree with the price, or be missing), so the counts
  // always add up to the number of programmes. Options with nothing in them
  // are hidden.
  const priceOptions = React.useMemo(
    () => PRICE_BUCKETS
      .map(b => ({ id: b.id, label: b.label, count: searched.filter(p => priceBucket(p) === b.id).length }))
      .filter(o => o.count > 0 || priceFilter.includes(o.id)),
    [searched, priceFilter],
  );

  const hasActiveFilter =
    terms.length > 0 ||
    categoryFilter.length > 0 || priceFilter.length > 0 ||
    levelFilter.length > 0

  function clearFilters() {
    setQuery("")
    setCategoryFilter([])
    setPriceFilter([])
    setLevelFilter([])
  }

  function passesFilters(p: PublicProgram): boolean {
    return (categoryFilter.length === 0 || (!!p.category       && categoryFilter.includes(p.category.id)))
      && (levelFilter.length    === 0   || levelFilter.includes(p.level))
      && (priceFilter.length    === 0   || priceFilter.includes(priceBucket(p)))
  }

  const filtered   = searched.filter(passesFilters)
  const total      = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const startIdx   = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endIdx     = Math.min(page * PAGE_SIZE, total)
  const pages      = pageWindow(page, totalPages)

  React.useEffect(() => { setPage(1) }, [
    categoryFilter, priceFilter, levelFilter, terms,
  ])

  return (
    <>
      {/* Hero */}
      <PageHero
        tagline="Professional Certificate Academy"
        captionTextOne="Build "
        highlightText="Expert Skills."
        captionTextTwo="Earn a Global Certificate"
        description="Short-term professional certification programs — typically 1 to 4 months — combining theoretical knowledge with applied learning across six key discipline areas."
        pageType="programs"
        imageUrl="/images/about-arps.webp"
        programCount={programs.length}
      />


      {/* Programs — sidebar + grid */}
      <section className="bg-white px-4 md:px-16 pb-20 pt-10 w-full border-t border-[#e8e8e8]">
        <div className="max-w-350 mx-auto flex flex-col lg:flex-row gap-8 w-full">

          {/* Left sidebar */}
          <aside className="lg:w-72 shrink-0">
            <div className="lg:sticky lg:top-32 px-0">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-[1rem] tracking-[-0.005em] font-semibold text-[#0474C4]">
                    Filters
                  </h3>
                  <button
                    type="button"
                    onClick={() => setFiltersOpen(o => !o)}
                    aria-expanded={filtersOpen}
                    aria-controls="programs-filter-options"
                    aria-label={filtersOpen ? "Hide filters" : "Show filters"}
                    className="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded border border-[#0474C4]/25 text-[#0474C4] hover:bg-[#0474C4]/8 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-90" : ""}`} />
                  </button>
                </div>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="font-body text-[0.6875rem] uppercase tracking-[0.07em] font-medium text-slate-500 hover:text-[#0474C4] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {/* Search sits above the filters and stays visible on mobile,
                  where the filter list is collapsed. */}
              <React.Suspense fallback={null}>
                <SearchFromUrl onFound={setQuery} />
              </React.Suspense>
              <form role="search" onSubmit={e => e.preventDefault()} className="relative mt-2 mb-3">
                <label htmlFor="program-search" className="sr-only">Search programmes</label>
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden />
                <input
                  id="program-search"
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search programmes"
                  autoComplete="off"
                  enterKeyHint="search"
                  className="w-full h-10 pl-9 pr-9 rounded-sm border border-[#0474C4]/20 bg-white font-body text-[0.875rem] text-ink placeholder:text-slate-400 outline-none focus:border-[#0474C4]/45 focus:ring-[3px] focus:ring-[#0474C4]/8 [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-6 h-6 rounded text-slate-400 hover:text-[#0474C4] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </form>

              <div
                id="programs-filter-options"
                className={`flex-col ${filtersOpen ? "flex" : "hidden"} sm:flex`}
              >
                <FilterAccordion
                  title="Category"
                  options={categories}
                  selected={categoryFilter}
                  onToggle={id => setCategoryFilter(toggleIn(categoryFilter, id))}
                  defaultOpen
                />
                {priceOptions.length > 0 && (
                  <FilterAccordion
                    title="Price"
                    options={priceOptions}
                    selected={priceFilter}
                    onToggle={id => setPriceFilter(toggleIn(priceFilter, id))}
                    defaultOpen
                  />
                )}
                {levelOptions.length > 0 && (
                  <FilterAccordion
                    title="Level"
                    options={levelOptions}
                    selected={levelFilter}
                    onToggle={id => setLevelFilter(toggleIn(levelFilter, id))}
                  />
                )}
              </div>
            </div>
          </aside>

          {/* Right — grid + pagination */}
          <div className="flex-1 min-w-0 flex flex-col gap-6">

            {/* Count */}
            {!loading && (
              <p className="font-body text-[0.8125rem] text-slate-500" aria-live="polite">
                {total !== 0 && (
                  <>Showing <span className="font-medium text-ink">{startIdx}–{endIdx}</span> of <span className="font-medium text-ink">{total}</span> {total === 1 ? "program" : "programs"}</>
                )}
              </p>
            )}

            {/* Grid */}
            {loading ? (
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="rounded-sm overflow-hidden border border-[#0474C4]/10 animate-pulse">
                    <div className="aspect-16/10 bg-slate-100" />
                    <div className="p-5 space-y-3">
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                      <div className="h-4 bg-slate-100 rounded w-full" />
                      <div className="h-3 bg-slate-100 rounded w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : paginated.length > 0 ? (
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                {paginated.map((prog) => {
                  const price = prog.price > 0 ? `$${prog.price.toLocaleString()}` : "Free";
                  const level = prog.level.charAt(0) + prog.level.slice(1).toLowerCase();

                  return (
                    <Link
                      href={`/programs/${prog.slug}`}
                      key={prog.id}
                      className="group bg-white rounded-sm overflow-hidden transition-all duration-300 cursor-pointer hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(13,27,42,0.1)]"
                    >
                      {/* 16:9 and fitted (not cropped) so the whole thumbnail shows. */}
                      <div className="relative aspect-video overflow-hidden bg-[#0B1625]">
                        <Image
                          src={prog.thumbnail || "/images/dummy/course-1.jpg"}
                          alt={prog.title}
                          fill
                          sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw"
                          className="object-contain"
                        />
                        {prog.featured && (
                          <span className="absolute top-3 left-3 bg-[#C8A96E] text-[#0D1B2A] text-[0.65rem] font-medium tracking-widest uppercase px-2.5 py-1 rounded-sm">
                            Featured
                          </span>
                        )}
                        <span className="absolute bottom-3 right-3 bg-[#071639] text-[#F7F3ED] font-body text-[0.78rem] font-medium tracking-[0.06em] px-3.5 py-1.5 rounded-sm">
                          {price}
                        </span>
                      </div>

                      <div className="px-5 pt-[1.3rem] pb-6">

                        <h3 className="font-heading text-[1.02rem] font-normal text-[#071639] leading-[1.35] mb-4 line-clamp-2">
                          {prog.title}
                        </h3>
                        <p className="font-body text-[0.8125rem] text-slate-500 leading-relaxed line-clamp-2">
                          {prog.excerpt}
                          </p>
              

                        <div className="flex flex-wrap gap-x-[1.2rem] gap-y-1.5 items-center mt-4">
                          {fmtWeeks(prog.weeks) && (
                            <>
                              <span className="flex items-center gap-1.25 text-[0.78rem] text-[#637AA3] font-light">
                                <CalendarHeart className="w-3.5 h-3.5 opacity-50" />
                                {fmtWeeks(prog.weeks)}
                              </span>
                              <span className="w-0.75 h-0.75 rounded-full bg-slate-400/30" />
                            </>
                          )}
                          {fmtTotalHours(prog.totalHours) && (
                            <>
                              <span className="flex items-center gap-1.25 text-[0.78rem] text-[#637AA3] font-light" title="Estimated total study time">
                                <svg className="w-3.5 h-3.5 opacity-50" viewBox="0 0 16 16" fill="none">
                                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
                                  <path d="M8 5v3.5l2 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                                </svg>
                                {fmtTotalHours(prog.totalHours)}
                              </span>
                              <span className="w-0.75 h-0.75 rounded-full bg-slate-400/30" />
                            </>
                          )}
                          <span className="flex items-center gap-1.25 text-[0.78rem] text-[#637AA3] font-light">
                            <svg className="w-3.5 h-3.5 opacity-50" viewBox="0 0 16 16" fill="none">
                              <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
                              <path d="M5 7h6M5 10h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                            </svg>
                            {level}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded p-10 text-center">
                <p className="font-heading text-[1rem] font-semibold text-ink mb-1.5">
                  {programs.length === 0
                    ? "No programs available"
                    : terms.length > 0
                      ? <>No programs match &ldquo;{query.trim()}&rdquo;</>
                      : "No programs match your filters"}
                </p>
                <p className="font-body text-[0.8125rem] text-slate-500">
                  {hasActiveFilter ? "Try a different word, or clear the search and filters." : "Check back soon — new programs are added regularly."}
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 font-body text-[0.75rem] uppercase tracking-[0.07em] font-medium text-[#0474C4] hover:underline cursor-pointer"
                  >
                    Clear search and filters
                  </button>
                )}
              </div>
            )}

            {/* Pagination footer */}
            {!loading && paginated.length > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-2">
                <p className="font-body text-[0.8125rem] text-slate-500">
                  Showing <span className="font-medium text-ink">{startIdx}–{endIdx}</span>{" "}
                  of <span className="font-medium text-ink">{total}</span> {total === 1 ? "program" : "programs"}
                </p>

                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className="font-body text-[0.75rem] tracking-[0.05em] uppercase font-medium px-3 py-1.5 rounded border border-[#0474C4]/20 text-slate-500 hover:border-[#0474C4] hover:text-[#0474C4] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Prev
                    </button>
                    {pages.map((p, i) =>
                      p === "…" ? (
                        <span key={`ellipsis-${i}`} className="font-body text-[0.8125rem] text-slate-400 px-2">…</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPage(p)}
                          className={`min-w-8 h-8 rounded font-body text-[0.8125rem] font-medium cursor-pointer transition-colors ${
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
                      className="font-body text-[0.75rem] tracking-[0.05em] uppercase font-medium px-3 py-1.5 rounded border border-[#0474C4]/20 text-slate-500 hover:border-[#0474C4] hover:text-[#0474C4] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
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
  );
};

export default withLayout(ProgramsPage);
