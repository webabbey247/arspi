"use client"

import Image from "next/image"
import { estimateLessonMinutes, fmtMins } from "@/lib/lesson-duration"
import { cn } from "@/lib/utils"
import { Icon, KIND_ICON, KIND_LABEL, lessonKind } from "./icons"
import type { Lesson } from "./types"

/** Stable per-lesson accent for the fallback stage, so a lesson without media
 *  still gets a distinct, repeatable look rather than a blank grey box. */
const STAGE_GRADIENTS = [
  "from-[#2C2368] via-[#4B3BA8] to-[#6655DF]",
  "from-[#0F2A4A] via-[#15496F] to-[#2E7BA6]",
  "from-[#3A1D52] via-[#6A2E73] to-[#A64B8B]",
  "from-[#113A33] via-[#1C6B52] to-[#3BA17C]",
  "from-[#4A2208] via-[#8A4418] to-[#C8762E]",
]

/** The lesson banner at the top of the stage. */
export function LessonBanner({ lesson, programTitle, thumbnail, sectionNumber, lessonIndex, lessonCount }: {
  lesson: Lesson
  programTitle: string
  thumbnail: string | null
  sectionNumber: number
  /** Zero-based position across the whole programme. */
  lessonIndex: number
  lessonCount: number
}) {
  const kind = lessonKind(lesson)
  return (
    <div className="bg-[#0B0E24]">
      {/* The programme cover carries the stage, under a scrim that
          darkens towards the bottom so the type stays legible. */}
      <div className="relative w-full aspect-[21/7] min-h-45 flex items-end overflow-hidden">
          {thumbnail ? (
            <Image
              src={thumbnail}
              alt={programTitle}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 70vw"
              className="object-cover"
            />
          ) : (
            <div className={cn(
              "absolute inset-0 bg-gradient-to-br",
              STAGE_GRADIENTS[lessonIndex % STAGE_GRADIENTS.length],
            )} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E24] via-[#0B0E24]/80 to-[#0B0E24]/30" />
          <div className="relative p-5 sm:p-8 w-full">
            <span className="block text-[12px] tracking-[0.12em] uppercase font-extrabold text-white/80 mb-1.5">
              Section {sectionNumber} · Lesson {lessonIndex + 1} of {lessonCount}
            </span>
            <p className="text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-0.035em] font-extrabold text-white max-w-3xl [text-shadow:0_2px_14px_rgba(0,0,0,0.5)]">
              {lesson.title}
            </p>
            <span className="inline-flex items-center gap-1.5 mt-3 px-2.5 py-1 rounded-full bg-white/18 text-white text-[11px] tracking-[0.12em] uppercase font-extrabold backdrop-blur-sm">
              {KIND_ICON[kind]}
              {KIND_LABEL[kind]} · {fmtMins(estimateLessonMinutes(lesson))}
            </span>
          </div>
        </div>
    </div>
  )
}

/** The lesson's title row: section, title, type and time, and how the
 *  lesson gets completed (quiz, submission, or a manual tick). */
export function LessonTitleRow({ lesson, sectionNumber, sectionTitle, completion }: {
  lesson: Lesson
  sectionNumber: number
  sectionTitle: string | undefined
  completion: React.ReactNode
}) {
  const kind = lessonKind(lesson)
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <span className="block text-[12px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF] mb-1.5 truncate">
            Section {sectionNumber} · {sectionTitle}
          </span>
          <h2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-0.035em] font-extrabold text-[#171C35]">
            {lesson.title}
          </h2>
          <p className="flex items-center gap-1.5 text-[11.5px] text-[#8A90A6] mt-1.5">
            <span>{KIND_ICON[kind]}</span>
            {KIND_LABEL[kind]}
            <span className="text-[#D8DAE5]">·</span>
            {fmtMins(estimateLessonMinutes(lesson))}
          </p>
        </div>

        {completion}
      </div>
    </div>
  )
}

const statusPillCls = "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold"

/** How the selected lesson is completed: a quiz-bearing lesson by passing its
 *  quizzes, a submission lesson by handing in the work (learners only), and
 *  anything else by the manual "Mark as complete" toggle. */
export function LessonCompletion({ hasQuiz, takesSubmission, done, pending, onToggle }: {
  hasQuiz: boolean
  /** Already false in a preview, where the manual toggle is shown instead. */
  takesSubmission: boolean
  done: boolean
  pending: boolean
  onToggle: () => void
}) {
  if (hasQuiz) {
    return (
      <span className={cn(statusPillCls, done ? "bg-emerald-50 text-emerald-700" : "bg-[#EEECFF] text-[#6655DF]")}>
        {done && Icon.check}
        {done ? "Quiz passed" : "Quiz required"}
      </span>
    )
  }
  if (takesSubmission) {
    return (
      <span className={cn(statusPillCls, done ? "bg-emerald-50 text-emerald-700" : "bg-[#EEECFF] text-[#6655DF]")}>
        {done && Icon.check}
        {done ? "Submitted · complete" : "Submit your work to complete"}
      </span>
    )
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={onToggle}
      className={cn(
        "shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        done
          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "bg-[#6655DF] text-white hover:bg-[#2C2368]",
      )}
    >
      {done && Icon.check}
      {done ? "Completed" : "Mark as complete"}
    </button>
  )
}
