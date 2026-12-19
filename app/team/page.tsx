"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import withLayout from "@/hooks/useLayout"
import PageHero from "@/components/sections/PageHero"
import type { PublicTeamCategory } from "@/services/team.service"
import { PAGE_BODY, photoWidth } from "./_components/layout"
import MemberGrid from "./_components/MemberGrid"
import TeamSkeleton from "./_components/TeamSkeleton"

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

      {loading && <TeamSkeleton />}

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
        <div className={PAGE_BODY}>
          {sections.map((category, i) => (
            <section key={category.id}>
              <h2 className="font-heading text-3xl sm:text-4xl md:text-5xl font-normal text-[#111] tracking-tight mb-8 sm:mb-10">
                {category.name}
              </h2>
              <MemberGrid members={category.members} photoClass={photoWidth(i)} />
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
