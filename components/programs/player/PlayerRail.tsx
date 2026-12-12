"use client"

import { useEffect } from "react"
import { estimateLessonMinutes, fmtMins } from "@/lib/lesson-duration"
import { cn } from "@/lib/utils"
import { Icon, KIND_ICON, lessonKind } from "./icons"
import type { Chapter, Lesson } from "./types"

type RailProps = {
  chapters: Chapter[]
  chapterUnlocked: boolean[]
  openChapters: Set<number>
  selectedLessonId: string | null
  query: string
  onQueryChange: (query: string) => void
  isLessonDone: (lesson: Lesson) => boolean
  onToggleChapter: (ci: number) => void
  onSelectLesson: (ci: number, lessonId: string) => void
}

/** The course content list: lesson search, then each section with its
 *  lessons. Shared by the desktop aside and the mobile drawer. */
export function PlayerRail({
  chapters, chapterUnlocked, openChapters, selectedLessonId, query, onQueryChange,
  isLessonDone, onToggleChapter, onSelectLesson,
}: RailProps) {
  const q = query.trim().toLowerCase()
  const railChapters = chapters.map((chapter, ci) => {
    const lessons = chapter.lessons ?? []
    return {
      ci, chapter, lessons,
      visible: q ? lessons.filter(l => l.title.toLowerCase().includes(q)) : lessons,
      doneCount: lessons.filter(isLessonDone).length,
      minutes: lessons.reduce((s, l) => s + estimateLessonMinutes(l), 0),
    }
  }).filter(c => !query.trim() || c.visible.length > 0)

  return (
    <>
      <div className="shrink-0 px-3.5 py-2.5 border-b border-[#DFE2ED] bg-white">
        <div className="relative">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A90A6]">{Icon.search}</span>
          <input
            value={query}
            onChange={e => onQueryChange(e.target.value)}
            placeholder="Search lessons…"
            className="w-full pl-8 pr-3 py-1.5 text-[14px] font-bold bg-[#FAFAFF] border border-[#DFE2ED] rounded-[9px] text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        {railChapters.length === 0 && (
          <p className="px-4 py-8 text-center text-[14px] font-bold text-[#8A90A6]">No lessons match “{query}”.</p>
        )}
        {railChapters.map(({ ci, chapter, lessons, visible, doneCount, minutes }) => {
          const unlocked = chapterUnlocked[ci]
          const open     = openChapters.has(ci) || !!query.trim()
          return (
            <div key={ci} className="border-b border-[#F0EFFA] last:border-none">
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => onToggleChapter(ci)}
                className={cn(
                  "w-full flex items-start justify-between gap-2 px-4 py-3 text-left transition-colors",
                  unlocked ? "cursor-pointer hover:bg-[#FAFAFF]" : "cursor-not-allowed opacity-55",
                )}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[14px] font-bold text-[#171C35]">
                    {!unlocked && <span className="text-[#8A90A6] shrink-0">{Icon.lock}</span>}
                    <span className="line-clamp-2">Section {ci + 1}: {chapter.title}</span>
                  </span>
                  <span className="block text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6] mt-1">
                    {doneCount} / {lessons.length} · {fmtMins(minutes)}
                  </span>
                </span>
                {unlocked && (
                  <span className={cn("shrink-0 text-[#69708A] mt-0.5 transition-transform", open && "rotate-180")}>{Icon.chevron}</span>
                )}
              </button>

              {!unlocked && (
                <p className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6] px-4 pb-2.5 -mt-1.5">Complete the previous section to unlock</p>
              )}

              {unlocked && open && (
                <div className="border-t border-[#F0EFFA] bg-[#FCFCFE]">
                  {visible.map((lesson, li) => (
                    <RailLesson
                      key={lesson.id ?? li}
                      lesson={lesson}
                      number={lessons.indexOf(lesson) + 1}
                      done={isLessonDone(lesson)}
                      active={!!lesson.id && lesson.id === selectedLessonId}
                      onSelect={() => lesson.id && onSelectLesson(ci, lesson.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

function RailLesson({ lesson, number, done, active, onSelect }: {
  lesson: Lesson; number: number; done: boolean; active: boolean; onSelect: () => void
}) {
  return (
    <button
      type="button"
      disabled={!lesson.id}
      onClick={onSelect}
      className={cn(
        "w-full flex items-start gap-2.5 px-3.5 py-2.5 text-left border-t border-[#F3F4FA] first:border-t-0 transition-colors relative",
        lesson.id ? "cursor-pointer" : "cursor-default",
        active ? "bg-[#EEECFF]" : "hover:bg-white",
      )}
    >
      {active && <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#6655DF]" />}
      <span className={cn(
        "mt-0.5 w-[15px] h-[15px] rounded-[4px] border-2 flex items-center justify-center shrink-0 transition-colors",
        done ? "bg-emerald-600 border-emerald-600 text-white" : "border-[#C9CCDD] text-transparent",
      )}>
        {Icon.check}
      </span>
      <span className="flex-1 min-w-0">
        <span className={cn(
          "block text-[14px] font-bold leading-snug",
          done ? "text-[#8A90A6]" : active ? "text-[#2C2368] font-semibold" : "text-[#171C35]",
        )}>
          {number}. {lesson.title}
        </span>
        <span className="flex items-center gap-1 text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6] mt-1">
          <span className="shrink-0">{KIND_ICON[lessonKind(lesson)]}</span>
          {fmtMins(estimateLessonMinutes(lesson))}
        </span>
      </span>
    </button>
  )
}

/** Desktop: the rail as a collapsible aside beside the stage. */
export function PlayerRailAside({ open, doneCount, totalLessons, children }: {
  open: boolean; doneCount: number; totalLessons: number; children: React.ReactNode
}) {
  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col shrink-0 border-l border-[#DFE2ED] bg-white transition-[width] duration-200 overflow-hidden",
        open ? "w-95" : "w-0 border-l-0",
      )}
    >
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 h-12 border-b border-[#DFE2ED]">
        <h2 className="text-[14px] font-bold text-[#171C35]">Course content</h2>
        <span className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">{doneCount}/{totalLessons}</span>
      </div>
      {children}
    </aside>
  )
}

/** Mobile: the rail slid in over the page. Mount it only while open; Escape
 *  closes it so it never traps a small-screen user. */
export function PlayerRailDrawer({ doneCount, totalLessons, onClose, children }: {
  doneCount: number; totalLessons: number; onClose: () => void; children: React.ReactNode
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div className="lg:hidden fixed inset-0 z-50 flex">
      <div className="flex-1 bg-[#0B0E24]/55" onClick={onClose} />
      <div className="w-[88%] max-w-90 bg-white flex flex-col shadow-2xl">
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 h-13 border-b border-[#DFE2ED]">
          <h2 className="text-[14px] font-bold text-[#171C35]">
            Course content
            <span className="ml-2 text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">{doneCount}/{totalLessons}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close course content"
            className="w-7 h-7 flex items-center justify-center rounded-full text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer"
          >
            {Icon.close}
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
