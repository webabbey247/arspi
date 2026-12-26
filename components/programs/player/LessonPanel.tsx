"use client"

import { useRef } from "react"
import { ContentBlockViewer, type QuizAnswerResult } from "@/components/programs/ContentBlockViewer"
import type { AssignmentSubmitResult } from "@/components/programs/AssignmentSubmitter"
import HowYouFinish from "@/components/programs/HowYouFinish"
import { sanitizeHtml } from "@/lib/sanitize"
import { cn } from "@/lib/utils"
import { Icon } from "./icons"
import { CertificateDownload, proseCls } from "./ui"
import ListenBar from "./ListenBar"
import type { Certificate, FlatEntry, Lesson, ProgramDetail } from "./types"

type Props = {
  lesson: Lesson
  program: ProgramDetail
  slug: string
  isPreview: boolean
  passedQuizIds: Set<string>
  onQuizAnswer: (blockId: string, selectedIndex: number, variantIndex?: number) => Promise<QuizAnswerResult>
  onAssignmentSubmitted: (result: AssignmentSubmitResult) => void
  prevEntry: FlatEntry | undefined
  nextEntry: FlatEntry | undefined
  /** The enrolment is complete. */
  completed: boolean
  allLessonsDone: boolean
  certificate: Certificate | null
  onSelectLesson: (ci: number, lessonId: string) => void
  onOpenGrades: () => void
}

/** The Lesson tab: intro, body, content blocks, then "Up next" (or the end
 *  of programme note) and Previous / Next. */
export default function LessonPanel({
  lesson, program, slug, isPreview, passedQuizIds, onQuizAnswer, onAssignmentSubmitted,
  prevEntry, nextEntry, completed, allLessonsDone, certificate, onSelectLesson, onOpenGrades,
}: Props) {
  // Every block renders in the order the author placed it. The header is
  // always the lesson banner: lifting the first video into it pulled that
  // video out of its place in the lesson and mislabelled mixed lessons.
  const bodyBlocks = lesson.blocks ?? []
  const hasContent = !!lesson.description || bodyBlocks.length > 0
  // What the Listen player reads: the lesson itself, not the navigation below.
  const contentRef = useRef<HTMLDivElement>(null)

  return (
    <div className="space-y-5">
      {(hasContent || lesson.orientation) && <ListenBar contentRef={contentRef} lessonId={lesson.id ?? lesson.title} />}
      <div ref={contentRef} className="space-y-5 [&_[data-listening]]:bg-[#FFF6D6] [&_[data-listening]]:rounded-[4px] [&_[data-listening]]:transition-colors">
      {lesson.orientation && (
        <section className="rounded-[14px] border border-[#DFE2ED] bg-[#FAFAFF] px-4 py-4 sm:px-5">
          <h3 className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF]">
            Why this lesson matters
          </h3>
          <div
            className={cn(proseCls, "mt-2 text-[#2C2368]")}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(lesson.orientation) }}
          />
        </section>
      )}
      {lesson.description && (
        <div className={proseCls} dangerouslySetInnerHTML={{ __html: sanitizeHtml(lesson.description) }} />
      )}
      {bodyBlocks.length > 0 && (
        <ContentBlockViewer
          blocks={bodyBlocks}
          quizProgress={passedQuizIds}
          onQuizAnswer={onQuizAnswer}
          programSlug={slug}
          preview={isPreview}
          onAssignmentSubmitted={onAssignmentSubmitted}
          finalProjectNote={<HowYouFinish compact policy={program} onOpenGrades={onOpenGrades} />}
        />
      )}
      </div>
      {!hasContent && (
        <p className="text-[13px] text-[#8A90A6] py-10 text-center">No content in this lesson yet.</p>
      )}

      {/* Up next */}
      {nextEntry ? (
        <button
          type="button"
          onClick={() => onSelectLesson(nextEntry.ci, nextEntry.lesson.id)}
          className="w-full text-left rounded-[14px] border border-[#DFE2ED] bg-white hover:border-[#6655DF] hover:shadow-[0_6px_20px_rgba(102,85,223,0.1)] transition-all px-4 py-3.5 flex items-center gap-3 cursor-pointer"
        >
          <span className="w-9 h-9 rounded-full bg-[#EEECFF] text-[#6655DF] flex items-center justify-center shrink-0">
            {Icon.play}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-bold uppercase tracking-[0.5px] text-[#8A90A6]">Up next</span>
            <span className="block text-[13.5px] font-semibold text-[#171C35] truncate mt-0.5">{nextEntry.lesson.title}</span>
          </span>
          <span className="shrink-0 text-[#6655DF]">{Icon.next}</span>
        </button>
      ) : completed ? (
        <div className="rounded-[14px] border border-emerald-200 bg-emerald-50 px-4 py-4 text-center">
          <p className="text-[13.5px] font-bold text-emerald-800">That&apos;s the whole program. Well done.</p>
          {certificate && (
            <CertificateDownload
              verifyCode={certificate.verifyCode}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[12.5px]"
            />
          )}
        </div>
      ) : allLessonsDone ? (
        <div className="rounded-[14px] border border-[#DFE2ED] bg-white px-4 py-4 text-center">
          <p className="text-[13.5px] font-bold text-[#171C35]">You&apos;ve finished every lesson.</p>
          <p className="text-[12.5px] text-[#69708A] mt-1">
            The course completes, and your certificate is issued, once your work is marked and passed.
          </p>
          <button
            type="button" onClick={onOpenGrades}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[12.5px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] transition-colors cursor-pointer"
          >
            View grades
          </button>
        </div>
      ) : null}

      {/* Prev / Next */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={!prevEntry}
          onClick={() => prevEntry && onSelectLesson(prevEntry.ci, prevEntry.lesson.id)}
          className={stepCls}
        >
          {Icon.prev} Previous
        </button>
        <button
          type="button"
          disabled={!nextEntry}
          onClick={() => nextEntry && onSelectLesson(nextEntry.ci, nextEntry.lesson.id)}
          className={stepCls}
        >
          Next {Icon.next}
        </button>
      </div>
    </div>
  )
}

const stepCls =
  "inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-[12px] font-semibold text-[#69708A] hover:text-[#6655DF] hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
