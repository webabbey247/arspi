import Image from "next/image"
import Link from "next/link"
import { sanitizeHtml } from "@/lib/sanitize"
import { fmtMins } from "@/lib/lesson-duration"
import { cn } from "@/lib/utils"
import { MARKING_TURNAROUND } from "@/components/programs/HowYouFinish"
import type { CourseHomeData, ItemStatus, MapModule } from "@/services/course-home.service"
import { certificateDownloadPath } from "@/lib/certificate-ref"
import CancelEnrollment from "./CancelEnrollment"

/**
 * The learner's course home: what the course is, how it's organised, how to
 * pass, what's due and where they are. Every section is optional and hidden
 * when it has nothing to show. The first lesson is always one click away.
 */

const kicker = "block text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF]"
const card   = "rounded-[16px] border border-[#DFE2ED] bg-white px-4 py-5 sm:px-6 sm:py-6"
const h2     = "text-[clamp(20px,2.2vw,24px)] leading-[1.2] tracking-[-0.02em] font-extrabold text-[#171C35]"
const prose  = "text-[14.5px] leading-relaxed text-[#2A3050] [&_p]:mb-3 last:[&_p]:mb-0 [&_ul]:list-disc [&_ul]:ml-5 [&_ol]:list-decimal [&_ol]:ml-5 [&_li]:mb-1 [&_strong]:font-bold [&_h2]:font-bold [&_h2]:text-[16px] [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:font-bold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_a]:text-[#6655DF] [&_a]:underline"

const STATUS: Record<ItemStatus, { label: string; cls: string }> = {
  not_started: { label: "Not started",    cls: "bg-[#F1F2F7] text-[#69708A]" },
  in_progress: { label: "In progress",    cls: "bg-[#EEECFF] text-[#6655DF]" },
  done:        { label: "Done",           cls: "bg-emerald-50 text-emerald-700" },
  submitted:   { label: "Submitted",      cls: "bg-sky-50 text-sky-700" },
  returned:    { label: "Changes needed", cls: "bg-amber-50 text-amber-700" },
}

const MODULE_STATUS: Record<MapModule["status"], { label: string; cls: string }> = {
  not_started: STATUS.not_started,
  in_progress: STATUS.in_progress,
  done:        STATUS.done,
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
}

const Icon = {
  lock:  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden><rect x="3" y="11" width="18" height="10" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>,
  check: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><polyline points="20 6 9 17 4 12" /></svg>,
  play:  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><polygon points="7 4 20 12 7 20 7 4" /></svg>,
  arrow: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>,
  chev:  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><polyline points="6 9 12 15 18 9" /></svg>,
}

function Cta({ data, tone = "dark" }: { data: CourseHomeData; tone?: "dark" | "light" }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
      <Link
        href={data.cta.href}
        className={cn(
          "inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[12px] text-[15px] font-bold transition-colors no-underline",
          tone === "dark" ? "bg-[#6655DF] text-white hover:bg-[#2C2368]" : "bg-white text-[#171C35] hover:bg-[#EEECFF]",
        )}
      >
        {Icon.play}
        {data.cta.label}
      </Link>
      {data.certificate && (
        <a
          href={certificateDownloadPath(data.certificate.verifyCode)}
          target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[12px] text-[14px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors no-underline"
        >
          Download your certificate
        </a>
      )}
      {data.cta.hint && (
        <span className={cn("text-[13.5px] font-semibold", tone === "dark" ? "text-[#69708A]" : "text-white/80")}>{data.cta.hint}</span>
      )}
    </div>
  )
}

function CourseMap({ modules }: { modules: MapModule[] }) {
  // Open the module the learner is working in (or the first unlocked one not
  // yet done); the rest stay folded so the page stays short.
  const current = modules.find(m => !m.locked && m.status !== "done") ?? null
  return (
    <div className="space-y-2.5">
      {modules.map(m => (
        <details key={m.id} open={m.id === current?.id} className="group rounded-[14px] border border-[#DFE2ED] bg-white overflow-hidden">
          <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-4 py-3.5 sm:px-5 flex items-start gap-3 hover:bg-[#FAFAFF]">
            <span className={cn(
              "mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[12px] font-extrabold",
              m.locked ? "bg-[#F1F2F7] text-[#8A90A6]" : m.status === "done" ? "bg-emerald-600 text-white" : "bg-[#EEECFF] text-[#6655DF]",
            )}>
              {m.locked ? Icon.lock : m.status === "done" ? Icon.check : m.number}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-[#171C35] leading-snug">{m.title}</span>
              <span className="block text-[12.5px] text-[#8A90A6] mt-0.5">
                {m.locked
                  ? <>Locked · finish <strong className="text-[#69708A]">{m.lockedBy}</strong> first</>
                  : `${m.items.length} item${m.items.length === 1 ? "" : "s"} · ${fmtMins(m.items.reduce((s, i) => s + i.minutes, 0))}`}
              </span>
            </span>
            {!m.locked && (
              <span className={cn("hidden sm:inline-flex shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-[0.08em]", MODULE_STATUS[m.status].cls)}>
                {MODULE_STATUS[m.status].label}
              </span>
            )}
            <span className="shrink-0 mt-1 text-[#8A90A6] transition-transform group-open:rotate-180">{Icon.chev}</span>
          </summary>

          <ul className="border-t border-[#F0EFFA] divide-y divide-[#F0EFFA]">
            {m.items.map(item => {
              const inner = (
                <>
                  <span className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center shrink-0",
                    m.locked ? "text-[#B5B9CB]" : item.status === "done" ? "bg-emerald-50 text-emerald-600" : "text-[#8A90A6]",
                  )}>
                    {m.locked ? Icon.lock : item.status === "done" ? Icon.check : <span className="w-2 h-2 rounded-full bg-current" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[14px] font-semibold leading-snug", m.locked ? "text-[#8A90A6]" : "text-[#171C35]")}>
                      {item.title}
                    </span>
                    <span className="block text-[12px] text-[#8A90A6] mt-0.5">
                      {item.kind === "final" ? "Final project" : item.kind === "assignment" ? "Assignment" : "Lesson"}
                      {item.minutes > 0 && ` · ${fmtMins(item.minutes)}`}
                    </span>
                  </span>
                  {!m.locked && (
                    <span className={cn("shrink-0 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-[0.06em]", STATUS[item.status].cls)}>
                      {STATUS[item.status].label}
                    </span>
                  )}
                </>
              )
              return (
                <li key={item.lessonId}>
                  {m.locked ? (
                    <div className="flex items-center gap-3 px-4 sm:px-5 py-3 cursor-not-allowed" aria-disabled>{inner}</div>
                  ) : (
                    <Link href={item.href} className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-[#FAFAFF] no-underline">{inner}</Link>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      ))}
    </div>
  )
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[12px] bg-[#FAFAFF] border border-[#F0EFFA] px-3.5 py-3">
      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[#8A90A6]">{label}</p>
      <p className="text-[15px] font-extrabold text-[#171C35] mt-1 leading-tight">{value}</p>
    </div>
  )
}

export default function CourseHome({ data }: { data: CourseHomeData }) {
  const { about, pass, progress } = data
  const hasAbout = !!about.overview || about.objectives.length > 0 || !!about.duration || !!about.format || about.modules > 0

  return (
    <div className="max-w-350 mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      <Link href="/student/programs" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#69708A] hover:text-[#6655DF] no-underline">
        <span className="rotate-180">{Icon.arrow}</span> My Learning
      </Link>

      {/* 1 · Header */}
      <header className="relative rounded-[20px] overflow-hidden min-h-56 flex items-end">
        <div className="absolute inset-0">
          {data.thumbnail ? (
            <Image src={data.thumbnail} alt="" fill priority sizes="(max-width: 1024px) 100vw, 1400px" className="object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2C2368] via-[#4B3BA8] to-[#6655DF]" />
          )}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E24] via-[#0B0E24]/80 to-[#0B0E24]/30" />
        <div className="relative w-full p-5 sm:p-8">
          <span className="block text-[11px] tracking-[0.12em] uppercase font-extrabold text-white/75 mb-2">Course home</span>
          <h1 className="text-[clamp(26px,3.6vw,40px)] leading-[1.1] tracking-[-0.035em] font-extrabold text-white max-w-3xl [text-shadow:0_2px_14px_rgba(0,0,0,0.45)]">
            {data.title}
          </h1>
          {data.tagline && <p className="text-[15px] text-white/80 mt-2 max-w-2xl">{data.tagline}</p>}
          <div className="mt-4 flex items-center gap-3 max-w-md">
            <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden">
              <div className={cn("h-full rounded-full", data.completed ? "bg-emerald-400" : "bg-[#A99BFF]")} style={{ width: `${progress.pct}%` }} />
            </div>
            <span className="text-[13px] font-bold text-white/85 shrink-0">{progress.pct}% complete</span>
          </div>
        </div>
      </header>

      {/* 2 · Welcome note, then the main button */}
      <section className={card}>
        {data.welcomeNote && (
          <div className="mb-6">
            <span className={cn(kicker, "mb-2")}>Welcome</span>
            <div className={prose} dangerouslySetInnerHTML={{ __html: sanitizeHtml(data.welcomeNote) }} />
          </div>
        )}
        <Cta data={data} />
      </section>

      {/* 3 · About this course */}
      {hasAbout && (
        <section className={card}>
          <span className={cn(kicker, "mb-1.5")}>About this course</span>
          <h2 className={h2}>What you&apos;ll do here</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            {about.duration && <Fact label="Duration" value={about.duration} />}
            {about.format && <Fact label="Format" value={about.format} />}
            {about.modules > 0 && <Fact label="Modules" value={`${about.modules} · ${about.lessons} items`} />}
            {about.contentMinutes > 0 && <Fact label="Content" value={fmtMins(about.contentMinutes)} />}
          </div>
          {about.overview && (
            <div className={cn(prose, "mt-5")} dangerouslySetInnerHTML={{ __html: sanitizeHtml(about.overview) }} />
          )}
          {about.objectives.length > 0 && (
            <div className="mt-5">
              <h3 className="text-[14px] font-bold text-[#171C35] mb-2.5">By the end you will be able to</h3>
              <ul className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
                {about.objectives.map((o, i) => (
                  <li key={i} className="flex gap-2.5 text-[14px] text-[#2A3050] leading-relaxed">
                    <span className="mt-1 w-4 h-4 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">{Icon.check}</span>
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 4 · Course map */}
      {data.map.length > 0 && (
        <section className={card}>
          <span className={cn(kicker, "mb-1.5")}>Course map</span>
          <h2 className={cn(h2, "mb-1")}>How the course is organized</h2>
          <p className="text-[13.5px] text-[#69708A] mb-4">Open any lesson from here. Each module unlocks once the one before it is finished.</p>
          <CourseMap modules={data.map} />
        </section>
      )}

      {/* 5 · How you pass */}
      <section className={card}>
        <span className={cn(kicker, "mb-1.5")}>How you pass</span>
        <h2 className={cn(h2, "mb-4")}>{pass.gradingEnabled ? "What you need to pass" : "What you need to finish"}</h2>
        {pass.gradingEnabled ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <Fact label="Pass mark" value={`${pass.passMark}% overall`} />
              <Fact label="Coursework" value={`${pass.quizWeight}% of marks`} />
              <Fact label="Final project" value={`${pass.projectWeight}% of marks`} />
              <Fact label="Each part" value={`At least ${pass.componentPassMark}%`} />
              {pass.maxQuizAttempts !== null && <Fact label="Quiz attempts" value={pass.maxQuizAttempts} />}
              {pass.maxProjectResubmissions !== null && <Fact label="Project resubmissions" value={pass.maxProjectResubmissions} />}
            </div>
            <ul className="mt-4 space-y-2 text-[14px] text-[#2A3050] leading-relaxed list-disc ml-5">
              <li>Coursework is your module assignments; the final project is marked on its own. You need at least {pass.componentPassMark}% in each, and {pass.passMark}% overall.</li>
              <li>A facilitator marks each piece of work, usually {MARKING_TURNAROUND} of you submitting.</li>
              <li>If work is returned, revise it and resubmit from its lesson. Your highest mark counts.</li>
              <li>Once you pass, your certificate is issued automatically and we email you.</li>
            </ul>
          </>
        ) : (
          <p className="text-[14px] text-[#2A3050] leading-relaxed">Complete every lesson and hand in the work each module asks for. Your certificate is issued automatically when you finish.</p>
        )}
      </section>

      {/* 6 · What's due */}
      {data.due.length > 0 && (
        <section className={card}>
          <span className={cn(kicker, "mb-1.5")}>What&apos;s due</span>
          <h2 className={cn(h2, "mb-1")}>Your submissions</h2>
          <p className="text-[13.5px] text-[#69708A] mb-4">Each piece is due a set number of days after you finish that module&apos;s lessons.</p>
          <ul className="space-y-2.5">
            {data.due.map(d => (
              <li key={d.href}>
                <Link href={d.href} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-[12px] border border-[#DFE2ED] px-4 py-3 hover:border-[#6655DF] no-underline">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-[#171C35]">{d.title}</span>
                    <span className="block text-[12.5px] text-[#8A90A6] mt-0.5">{d.module}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold sm:text-right">
                    {d.status === "submitted" && <span className="text-sky-700">Submitted {d.submittedAt ? new Date(d.submittedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""} · awaiting marking</span>}
                    {d.status === "accepted"  && <span className="text-emerald-700">Marked</span>}
                    {d.status === "returned"  && <span className="text-amber-700">Returned · resubmit</span>}
                    {d.status === "open" && (
                      d.dueAt
                        ? <span className={d.overdue ? "text-red-600" : "text-[#171C35]"}>{d.overdue ? "Overdue · was due " : "Due "}{fmtDate(d.dueAt)}</span>
                        : <span className="text-[#69708A]">{d.moduleDone ? `Due within ${d.days} days of finishing the module` : `Due ${d.days} days after you finish this module's lessons`}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7 · Your progress */}
      <section className={card}>
        <span className={cn(kicker, "mb-1.5")}>Your progress</span>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className={h2}>{progress.pct}% complete</h2>
          <span className="text-[13px] font-semibold text-[#69708A]">{progress.lessonsDone} of {progress.lessonsTotal} items done</span>
        </div>
        <div className="mt-3 h-2.5 rounded-full bg-[#F0EFFA] overflow-hidden">
          <div className={cn("h-full rounded-full", data.completed ? "bg-emerald-500" : "bg-[#6655DF]")} style={{ width: `${progress.pct}%` }} />
        </div>
        {progress.grade && (
          <p className="mt-4 text-[14px] text-[#2A3050]">
            Overall grade so far: <strong>{progress.grade.finalMarks} / 100</strong>
            {" "}({progress.grade.passed ? "passed" : `pass mark ${progress.grade.passMark}`})
          </p>
        )}
        {progress.marks.length > 0 && (
          <div className="mt-4">
            <h3 className="text-[14px] font-bold text-[#171C35] mb-2">Latest marks</h3>
            <ul className="space-y-1.5">
              {progress.marks.map((m, i) => (
                <li key={i} className="flex items-center gap-3 text-[14px]">
                  <span className="flex-1 min-w-0 truncate text-[#2A3050]">{m.title}</span>
                  {m.gradeBand && <span className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-[0.06em] bg-[#EEECFF] text-[#6655DF]">{m.gradeBand}</span>}
                  <span className={cn("font-bold shrink-0", m.status === "returned" ? "text-amber-700" : "text-[#171C35]")}>{m.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href={progress.feedbackHref} className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-bold text-[#6655DF] hover:text-[#2C2368] no-underline">
          {progress.marks.length > 0 ? "See all marks and feedback" : "See your grades and feedback"} {Icon.arrow}
        </Link>
      </section>

      {/* 8 · Your facilitator */}
      {data.facilitators.length > 0 && (
        <section className={card}>
          <span className={cn(kicker, "mb-1.5")}>Your facilitator{data.facilitators.length > 1 ? "s" : ""}</span>
          <ul className="mt-3 grid sm:grid-cols-2 gap-3">
            {data.facilitators.map((f, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="relative w-12 h-12 rounded-full overflow-hidden bg-[#EEECFF] text-[#6655DF] font-extrabold flex items-center justify-center shrink-0">
                  {f.imageUrl
                    ? <Image src={f.imageUrl} alt={f.name} fill sizes="48px" className="object-cover" />
                    : f.name.split(/\s+/).map(w => w[0]).slice(0, 2).join("")}
                </span>
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-bold text-[#171C35]">{f.name}</span>
                  {f.title && <span className="block text-[12.5px] text-[#69708A]">{f.title}</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13.5px] text-[#69708A]">
            Questions about the course or your work?{" "}
            <Link href="/contact" className="font-bold text-[#6655DF] hover:text-[#2C2368]">Contact the course team</Link>.
          </p>
        </section>
      )}

      {/* 9 · Questions */}
      {data.faqs.length > 0 && (
        <section className={card}>
          <span className={cn(kicker, "mb-1.5")}>Questions</span>
          <h2 className={cn(h2, "mb-3")}>Frequently asked</h2>
          <div className="divide-y divide-[#F0EFFA]">
            {data.faqs.map((f, i) => (
              <details key={i} className="group py-3">
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-start gap-3">
                  <span className="flex-1 text-[14.5px] font-bold text-[#171C35]">{f.q}</span>
                  <span className="shrink-0 mt-0.5 text-[#8A90A6] transition-transform group-open:rotate-180">{Icon.chev}</span>
                </summary>
                <div className={cn(prose, "mt-2 text-[#69708A]")} dangerouslySetInnerHTML={{ __html: sanitizeHtml(f.a) }} />
              </details>
            ))}
          </div>
        </section>
      )}

      {/* The main button again, for whoever read to the bottom */}
      <section className="rounded-[16px] bg-[#171C35] px-4 py-5 sm:px-6 sm:py-6">
        <p className="text-[16px] font-extrabold text-white mb-3">Ready when you are.</p>
        <Cta data={data} tone="light" />
      </section>

      {data.cancellable && <CancelEnrollment slug={data.slug} />}
    </div>
  )
}
