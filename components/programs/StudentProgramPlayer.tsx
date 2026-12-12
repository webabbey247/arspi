"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import StudentAssessments from "@/components/assessments/StudentAssessments"
import { CoursePlayerSkeleton } from "@/components/ui/skeleton"
import PreviewBanner from "@/components/programs/PreviewBanner"
import { estimateLessonMinutes } from "@/lib/lesson-duration"
import {
  adjacentLessons, chapterUnlockStates, flattenLessons, isChapterDone, isLessonDone,
  lessonTakesSubmission, pickStartLesson, progressPct, quizBlockIds,
} from "@/lib/curriculum-progress"
import { usePlayerProgress, useRememberLesson } from "./player/usePlayerProgress"
import PlayerTopBar from "./player/PlayerTopBar"
import { PlayerRail, PlayerRailAside, PlayerRailDrawer } from "./player/PlayerRail"
import { LessonBanner, LessonCompletion, LessonTitleRow } from "./player/LessonHeader"
import PlayerTabs from "./player/PlayerTabs"
import LessonPanel from "./player/LessonPanel"
import OverviewPanel from "./player/OverviewPanel"
import TimetablePanel from "./player/TimetablePanel"
import ResourcesPanel, { collectResources } from "./player/ResourcesPanel"
import InstructorsPanel, { asFacilitators } from "./player/InstructorsPanel"
import { chaptersOf, type Lesson, type PlayerPreview, type TabKey } from "./player/types"

export type { PlayerPreview }

/**
 * The learner's course player. Shared by the student dashboard and by the
 * admin/instructor "Preview as student" view, so staff see exactly what a
 * learner sees rather than a look-alike that drifts out of date.
 */
export default function StudentProgramPlayer({ slug, preview }: { slug: string; preview?: PlayerPreview }) {
  const apiBase = preview ? `/api/preview/programs/${slug}` : `/api/student/programs/${slug}`
  const backHref = preview?.backHref ?? `/student/programs/${slug}`
  const isPreview = !!preview

  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [openChapters, setOpenChapters] = useState<Set<number>>(new Set())
  const [tab, setTab]             = useState<TabKey>("lesson")
  const [railOpen, setRailOpen]   = useState(true)   // desktop: collapse the rail
  const [drawerOpen, setDrawerOpen] = useState(false) // mobile: slide the rail in
  const [railQuery, setRailQuery] = useState("")

  const stageRef = useRef<HTMLDivElement>(null)

  const {
    data, loading, error, completedIds, passedQuizIds, pendingId,
    answerQuiz, onAssignmentSubmitted, toggleLesson,
  } = usePlayerProgress({
    slug, apiBase, isPreview,
    onLoaded(d, completed, passed) {
      // A link can ask for a lesson (?lesson=<id>) or a tab (?tab=assessments),
      // e.g. "Resubmit your work" or "View grades" on the dashboard. A
      // requested lesson in a locked chapter is ignored.
      const params = new URLSearchParams(window.location.search)
      const chosen = pickStartLesson(chaptersOf(d.program?.curriculum), completed, passed, {
        wantedLessonId: params.get("lesson"),
        ignoreLocks: isPreview,
      })
      const wantedTab = params.get("tab")
      if (wantedTab === "assessments" || wantedTab === "overview") setTab(wantedTab)
      if (chosen) {
        setSelectedLessonId(chosen.lesson.id!)
        setOpenChapters(new Set([chosen.ci]))
      }
    },
  })

  useRememberLesson(slug, selectedLessonId, isPreview)

  const lessonDone = (lesson: Lesson) => isLessonDone(lesson, completedIds, passedQuizIds)

  function toggleChapter(ci: number) {
    setOpenChapters(cur => {
      const next = new Set(cur)
      if (next.has(ci)) next.delete(ci)
      else next.add(ci)
      return next
    })
  }

  function selectLesson(ci: number, lessonId: string) {
    setSelectedLessonId(lessonId)
    setOpenChapters(cur => new Set(cur).add(ci))
    setTab("lesson")
    setDrawerOpen(false)
    // Moving between lessons should start at the top of the new one, not
    // wherever the previous lesson happened to be scrolled to.
    stageRef.current?.scrollTo({ top: 0, behavior: "smooth" })
  }

  if (loading) return <CoursePlayerSkeleton />

  if (error || !data) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
        <p className="text-[13px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error || "Programme not found."}</p>
        <Link href={backHref} className="inline-block mt-4 text-[13px] font-semibold text-[#6655DF] hover:text-[#2C2368]">← {preview ? "Back to programme" : "Back to course home"}</Link>
      </div>
    )
  }

  const { program, enrollment, totalLessons, certificate } = data
  const chapters  = chaptersOf(program.curriculum)
  const completed = enrollment.status === "COMPLETED"
  const allLessonsDone = totalLessons > 0 && chapters.every(c => isChapterDone(c, completedIds, passedQuizIds))
  const pct = progressPct(completedIds.size, totalLessons, enrollment.status)

  // In a staff preview every chapter is open, so any lesson can be reviewed
  // without first working through the ones before it.
  const chapterUnlocked = chapterUnlockStates(chapters, completedIds, passedQuizIds, isPreview)

  // Flat, ordered list of every lesson across every chapter — used to find the
  // selected lesson's chapter, to number the rail, and for Previous/Next.
  const flat            = flattenLessons(chapters, chapterUnlocked)
  const selectedIndex   = flat.findIndex(f => f.lesson.id === selectedLessonId)
  const selected        = selectedIndex >= 0 ? flat[selectedIndex] : null
  const selectedChapter = selected ? chapters[selected.ci] : null
  const { prev: prevEntry, next: nextEntry } = adjacentLessons(flat, selectedIndex)

  const totalMinutes = flat.reduce((sum, f) => sum + estimateLessonMinutes(f.lesson), 0)
  const doneMinutes  = flat.filter(f => lessonDone(f.lesson)).reduce((s, f) => s + estimateLessonMinutes(f.lesson), 0)
  const facilitators = asFacilitators(program.facilitators)
  const resources    = collectResources(chapters, chapterUnlocked)

  const railBody = (
    <PlayerRail
      chapters={chapters}
      chapterUnlocked={chapterUnlocked}
      openChapters={openChapters}
      selectedLessonId={selectedLessonId}
      query={railQuery}
      onQueryChange={setRailQuery}
      isLessonDone={lessonDone}
      onToggleChapter={toggleChapter}
      onSelectLesson={selectLesson}
    />
  )

  return (
    <div className="h-full flex flex-col bg-[#0B0E24]">

      {preview && <PreviewBanner slug={slug} role={preview.role} current="student" />}

      <PlayerTopBar
        title={program.title}
        backHref={backHref}
        isPreview={isPreview}
        pct={pct}
        completed={completed}
        allLessonsDone={allLessonsDone}
        doneCount={completedIds.size}
        totalLessons={totalLessons}
        minutesLeft={Math.max(0, totalMinutes - doneMinutes)}
        certificate={certificate}
        railOpen={railOpen}
        onToggleRail={() => setRailOpen(o => !o)}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      {/* ── Stage + rail ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex min-h-0">

        <div ref={stageRef} className="flex-1 min-w-0 overflow-y-auto bg-[#F5F6FB]">
          {chapters.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <p className="text-[13px] text-[#8A90A6]">This programme&apos;s curriculum hasn&apos;t been published yet.</p>
            </div>
          ) : !selected ? (
            <div className="px-4 py-16 text-center">
              <p className="text-[13px] text-[#8A90A6]">Select a lesson from Course content to get started.</p>
            </div>
          ) : (
            <>
              <LessonBanner
                lesson={selected.lesson}
                programTitle={program.title}
                thumbnail={program.thumbnail}
                sectionNumber={selected.ci + 1}
                lessonIndex={selectedIndex}
                lessonCount={flat.length}
              />

              {/* Lesson bar */}
              <div className="bg-white border-b border-[#DFE2ED]">
                <LessonTitleRow
                  lesson={selected.lesson}
                  sectionNumber={selected.ci + 1}
                  sectionTitle={selectedChapter?.title}
                  completion={
                    <LessonCompletion
                      hasQuiz={quizBlockIds(selected.lesson).length > 0}
                      takesSubmission={lessonTakesSubmission(selected.lesson) && !preview}
                      done={lessonDone(selected.lesson)}
                      pending={pendingId === selected.lesson.id}
                      onToggle={() => toggleLesson(selected.lesson.id, !lessonDone(selected.lesson))}
                    />
                  }
                />
                <PlayerTabs
                  active={tab}
                  onChange={setTab}
                  resourceCount={resources.length}
                  instructorCount={facilitators.length + 1}
                />
              </div>

              {/* Tab panels */}
              <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-16">
                {tab === "lesson" && (
                  <LessonPanel
                    lesson={selected.lesson}
                    program={program}
                    slug={slug}
                    isPreview={isPreview}
                    passedQuizIds={passedQuizIds}
                    onQuizAnswer={answerQuiz}
                    onAssignmentSubmitted={onAssignmentSubmitted}
                    prevEntry={prevEntry}
                    nextEntry={nextEntry}
                    completed={completed}
                    allLessonsDone={allLessonsDone}
                    certificate={certificate}
                    onSelectLesson={selectLesson}
                    onOpenGrades={() => setTab("assessments")}
                  />
                )}

                {tab === "overview" && (
                  <OverviewPanel
                    program={program}
                    totalLessons={totalLessons}
                    totalMinutes={totalMinutes}
                    sectionCount={chapters.length}
                    certificate={certificate}
                    onOpenGrades={() => setTab("assessments")}
                  />
                )}

                {/* Self-loading: it fetches its own board, and renders a
                    "not graded" note when the programme has grading off. */}
                {tab === "assessments" && <StudentAssessments slug={slug} preview={isPreview} />}

                {tab === "timetable" && <TimetablePanel slug={slug} isPreview={isPreview} />}

                {tab === "resources" && <ResourcesPanel resources={resources} />}

                {tab === "instructors" && <InstructorsPanel program={program} facilitators={facilitators} />}
              </div>
            </>
          )}
        </div>

        {chapters.length > 0 && (
          <PlayerRailAside open={railOpen} doneCount={completedIds.size} totalLessons={totalLessons}>
            {railBody}
          </PlayerRailAside>
        )}
      </div>

      {drawerOpen && chapters.length > 0 && (
        <PlayerRailDrawer doneCount={completedIds.size} totalLessons={totalLessons} onClose={() => setDrawerOpen(false)}>
          {railBody}
        </PlayerRailDrawer>
      )}
    </div>
  )
}
