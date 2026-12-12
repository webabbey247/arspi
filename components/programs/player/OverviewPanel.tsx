"use client"

import HowYouFinish from "@/components/programs/HowYouFinish"
import { fmtMins } from "@/lib/lesson-duration"
import { sanitizeHtml } from "@/lib/sanitize"
import { Icon } from "./icons"
import { CertificateDownload, StatTile, proseCls } from "./ui"
import type { Certificate, ProgramDetail } from "./types"
import { LEVEL_LABELS } from "@/lib/levels"

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim() !== "") : []
}

/** The Overview tab: programme facts, how it finishes, objectives, about,
 *  audience and certificate. */
export default function OverviewPanel({ program, totalLessons, totalMinutes, sectionCount, certificate, onOpenGrades }: {
  program: ProgramDetail
  totalLessons: number
  totalMinutes: number
  sectionCount: number
  certificate: Certificate | null
  onOpenGrades: () => void
}) {
  const objectives = asStringArray(program.learningObjectives)
  const audience   = asStringArray(program.targetAudience)

  return (
    <div className="space-y-6">
      <div>
        <span className="block text-[12px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF] mb-1.5">Programme</span>
        <h3 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-0.035em] font-extrabold text-[#171C35]">{program.title}</h3>
        {program.tagline && <p className="text-[14px] text-[#69708A] mt-1.5">{program.tagline}</p>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        <StatTile label="Level"   value={LEVEL_LABELS[program.level] ?? program.level} />
        <StatTile label="Lessons" value={totalLessons} />
        <StatTile label="Content" value={`${fmtMins(totalMinutes)}`} />
        <StatTile label="Sections" value={sectionCount} />
        {program.duration && <StatTile label="Duration" value={program.duration} />}
        {program.format   && <StatTile label="Format"   value={program.format} />}
        {program.category && <StatTile label="Category" value={program.category.name} />}
        {program.rating != null && (
          <StatTile
            label="Rating"
            value={<>{program.rating.toFixed(1)} <span className="text-amber-500">★</span>{program.reviewCount ? <span className="text-[11px] font-semibold text-[#8A90A6]"> ({program.reviewCount})</span> : null}</>}
          />
        )}
        {program.enrolledCount != null && <StatTile label="Enrolled" value={program.enrolledCount.toLocaleString()} />}
        {program.countriesCount != null && <StatTile label="Countries" value={program.countriesCount} />}
      </div>

      <p className="text-[11px] text-[#8A90A6] -mt-3">
        Content times are estimated from each lesson&apos;s material, not measured playback.
      </p>

      <HowYouFinish policy={program} onOpenGrades={onOpenGrades} />

      {objectives.length > 0 && (
        <section>
          <h4 className="text-[13px] font-bold text-[#171C35] mb-2.5">What you&apos;ll learn</h4>
          <ul className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
            {objectives.map((o, i) => (
              <li key={i} className="flex items-start gap-2 text-[13.5px] text-[#171C35] leading-snug">
                <span className="mt-0.5 text-emerald-600 shrink-0">{Icon.check}</span>
                {o}
              </li>
            ))}
          </ul>
        </section>
      )}

      {program.overview && (
        <section>
          <h4 className="text-[13px] font-bold text-[#171C35] mb-2">About this programme</h4>
          <div className={proseCls} dangerouslySetInnerHTML={{ __html: sanitizeHtml(program.overview) }} />
        </section>
      )}

      {audience.length > 0 && (
        <section>
          <h4 className="text-[13px] font-bold text-[#171C35] mb-2.5">Who this is for</h4>
          <ul className="space-y-1.5">
            {audience.map((a, i) => (
              <li key={i} className="flex items-start gap-2 text-[13.5px] text-[#171C35] leading-snug">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#6655DF] shrink-0" />
                {a}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-[14px] border border-[#DFE2ED] bg-white p-4">
        <h4 className="text-[13px] font-bold text-[#171C35]">Certificate</h4>
        <p className="text-[12.5px] text-[#69708A] mt-1">
          {certificate
            ? "Issued — you can download it any time."
            : `Awarded automatically once all ${totalLessons} lessons are complete.`}
        </p>
        {certificate && (
          <CertificateDownload
            verifyCode={certificate.verifyCode}
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px]"
          />
        )}
      </section>
    </div>
  )
}
