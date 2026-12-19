"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import withLayout from "@/hooks/useLayout"
import PageHero from "@/components/sections/PageHero"
import RichTextView from "@/components/ui/RichTextView"
import type { PublicTeamCategory } from "@/services/team.service"

type Member = PublicTeamCategory["members"][number]

function Initials({ name }: { name: string }) {
  const text = name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase() || "?"
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0474C4]/20 to-[#0474C4]/5">
      <span className="font-heading text-[1.75rem] sm:text-[2rem] md:text-[2.5rem] font-semibold text-[#0474C4]/70 select-none">
        {text}
      </span>
    </div>
  )
}

/** Short bio, cut to a few lines with a toggle when there is more to read. */
function Bio({ member }: { member: Member }) {
  const id  = React.useId()
  const box = React.useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = React.useState(false)
  const [isLong, setIsLong]     = React.useState(false)

  // Whether the text is cut off depends on the column width, so re-measure
  // when that changes. Expanded text is never cut off, so skip it then.
  React.useEffect(() => {
    const el = box.current
    if (!el || expanded) return
    const observer = new ResizeObserver(() => setIsLong(el.scrollHeight > el.clientHeight + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [expanded])

  if (!member.description) return null
  return (
    <div className="mt-3">
      <div ref={box} id={id} className={expanded ? undefined : "line-clamp-3"}>
        <RichTextView
          value={member.description}
          className="font-body text-[0.8125rem] leading-relaxed text-slate-500 break-words [&_*]:text-inherit [&_p]:text-[length:inherit] [&_p]:leading-relaxed"
        />
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          aria-expanded={expanded}
          aria-controls={id}
          aria-label={`${expanded ? "Read less" : "Read more"} about ${member.name}`}
          className="mt-1 py-1 font-body text-[0.8125rem] font-medium text-[#0474C4] hover:underline underline-offset-4 cursor-pointer"
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </div>
  )
}

function MemberGrid({ members }: { members: Member[] }) {
  // Photos are optional. When nobody in the category has one, leave the
  // picture boxes out altogether.
  const showPhotos = members.some(m => m.coverImage)
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10">
      {members.map(m => (
        <div key={m.id} className="min-w-0">
          {showPhotos && (
            <div className="relative w-full aspect-square overflow-hidden bg-[#e8e8e8] mb-4">
              {m.coverImage ? (
                <Image
                  src={m.coverImage}
                  alt={m.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover object-top"
                />
              ) : (
                <Initials name={m.name} />
              )}
            </div>
          )}
          <h3 className="font-heading text-[1.02rem] font-normal text-[#071639] leading-[1.35]">
            {m.name}
          </h3>
          <p className="text-[0.75rem] text-[#777] font-light mt-1 leading-relaxed">
            {m.position}
          </p>
          <Bio member={m} />
        </div>
      ))}
    </div>
  )
}

const TeamPage = () => {
  const [team, setTeam]       = React.useState<PublicTeamCategory[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    fetch("/api/team/public")
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => setTeam(d.categories ?? []))
      .catch(() => setTeam([]))
      .finally(() => setLoading(false))
  }, [])

  // Empty categories are left out.
  const sections = team.filter(c => c.members.length > 0)
  const isEmpty  = !loading && sections.length === 0

  return (
    <>
      <PageHero
        tagline="Our Team"
        captionTextOne="The people behind "
        highlightText="ARPS Institute"
        captionTextTwo=""
        description="Researchers, educators, and operators committed to evidence-based learning and inclusive growth."
        pageType="team"
        imageUrl="/images/about-arps.webp"
      />

      {/* Loading skeletons */}
      {loading && (
        <section className="bg-white px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20">
          <div className="h-9 w-64 bg-[#f0efec] animate-pulse rounded mb-8 sm:mb-10" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-3">
                <div className="aspect-square bg-[#f5f4f1] animate-pulse" />
                <div className="h-3 w-3/4 bg-[#f0efec] animate-pulse rounded" />
                <div className="h-2.5 w-1/2 bg-[#f0efec] animate-pulse rounded" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Empty state */}
      {isEmpty && (
        <section className="bg-white px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-16 sm:py-20 md:py-24">
          <div className="border border-dashed border-[#ddd] rounded p-8 sm:p-12 md:p-14 text-center max-w-lg mx-auto">
            <p className="font-heading text-[1.125rem] sm:text-[1.25rem] font-normal text-[#111] mb-2">
              Profiles coming soon
            </p>
            <p className="font-body text-[0.8125rem] sm:text-[0.875rem] text-[#888] leading-relaxed">
              We&apos;re putting the finishing touches on team profiles. Check back shortly.
            </p>
          </div>
        </section>
      )}

      {sections.length > 0 && (
        <div className="bg-white px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20 w-full space-y-14 sm:space-y-20">
          {sections.map(category => (
            <section key={category.id}>
              <h2 className="font-heading text-3xl sm:text-4xl md:text-5xl font-normal text-[#111] tracking-tight mb-8 sm:mb-10">
                {category.name}
              </h2>
              <MemberGrid members={category.members} />
            </section>
          ))}
        </div>
      )}

      {/* Join CTA */}
      {!loading && (
        <section className="bg-[#060D14] px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20 w-full">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 md:gap-8">
            <div className="max-w-lg">
              <p className="font-body text-[0.65rem] tracking-[0.15em] uppercase text-[#0474C4] font-medium mb-3 sm:mb-4">
                Join Us
              </p>
              <h2 className="font-heading text-3xl sm:text-4xl md:text-5xl font-normal text-white leading-[1.1] tracking-tight">
                Want to be part of our team?
              </h2>
              <p className="font-body text-[0.875rem] sm:text-[0.9375rem] text-white/50 leading-relaxed mt-3 sm:mt-4">
                We&apos;re always looking for curious minds and driven professionals to grow with us.
              </p>
            </div>
            <Link
              href="/careers"
              className="group inline-flex items-center gap-3 border border-white/20 hover:border-[#0474C4] text-white hover:text-[#0474C4] font-body text-[0.8125rem] sm:text-[0.875rem] tracking-wide px-5 sm:px-7 py-3 sm:py-4 transition-colors duration-300 whitespace-nowrap self-start md:self-auto"
            >
              View open roles
              <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      )}
    </>
  )
}

export default withLayout(TeamPage)
