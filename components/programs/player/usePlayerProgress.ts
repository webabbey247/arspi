"use client"

import { useEffect, useRef, useState } from "react"
import type { QuizAnswerResult } from "@/components/programs/ContentBlockViewer"
import type { AssignmentSubmitResult } from "@/components/programs/AssignmentSubmitter"
import type { ApiResponse } from "./types"

type Options = {
  slug: string
  /** Learner or staff-preview programme endpoint. */
  apiBase: string
  isPreview: boolean
  /** Runs once per load, in the same update as the data, with the learner's
   *  progress — so the caller can pick a starting lesson without a flash. */
  onLoaded: (data: ApiResponse, completed: Set<string>, passed: Set<string>) => void
}

/**
 * Loads the programme for the player and owns the learner's progress:
 * completed lessons, passed quizzes, enrolment status and certificate.
 * In a staff preview nothing is written; ticks live only in this tab.
 */
export function usePlayerProgress({ slug, apiBase, isPreview, onLoaded }: Options) {
  const [data, setData]       = useState<ApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState("")
  const [completedIds, setCompletedIds]   = useState<Set<string>>(new Set())
  const [passedQuizIds, setPassedQuizIds] = useState<Set<string>>(new Set())
  const [pendingId, setPendingId] = useState<string | null>(null)

  const onLoadedRef = useRef(onLoaded)
  useEffect(() => { onLoadedRef.current = onLoaded })

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError("")
      try {
        const res = await fetch(apiBase)
        const d   = await res.json()
        if (!res.ok) throw new Error(d.error ?? "Failed to load programme.")
        if (cancelled) return
        setData(d)
        const completed = new Set<string>(d.completedIds ?? [])
        const passed    = new Set<string>(d.passedQuizIds ?? [])
        setCompletedIds(completed)
        setPassedQuizIds(passed)
        onLoadedRef.current(d, completed, passed)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Something went wrong.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [apiBase, isPreview])

  async function answerQuiz(blockId: string, selectedIndex: number, variantIndex = 0): Promise<QuizAnswerResult> {
    if (isPreview) {
      // Checked server-side so the answer key never ships, but nothing is saved.
      const res = await fetch(`${apiBase}/quizzes/${blockId}`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ selectedIndex, variantIndex }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) return { correct: false }
      if (!d.correct) return { correct: false, explanation: d.explanation ?? null }
      setPassedQuizIds(cur => new Set(cur).add(blockId))
      return { correct: true }
    }
    const res = await fetch(`/api/student/programs/${slug}/quizzes/${blockId}`, {
      method:  "PATCH",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ selectedIndex, variantIndex }),
    })
    const d = await res.json().catch(() => ({}))
    if (!res.ok) return { correct: false }

    setPassedQuizIds(new Set<string>(d.passedQuizIds ?? []))
    if (Array.isArray(d.completedIds)) setCompletedIds(new Set<string>(d.completedIds))
    setData(cur => cur ? {
      ...cur,
      enrollment: d.enrollment ? { ...cur.enrollment, status: d.enrollment.status, completedAt: d.enrollment.completedAt } : cur.enrollment,
      certificate: d.certificate ?? cur.certificate,
    } : cur)
    return { correct: !!d.correct, explanation: d.explanation ?? null }
  }

  /** A submission completes its lesson server-side; mirror the new progress. */
  function onAssignmentSubmitted(d: AssignmentSubmitResult) {
    if (Array.isArray(d.completedIds)) setCompletedIds(new Set<string>(d.completedIds))
    setData(cur => cur ? {
      ...cur,
      enrollment: d.enrollment
        ? { ...cur.enrollment, status: d.enrollment.status as ApiResponse["enrollment"]["status"], completedAt: d.enrollment.completedAt }
        : cur.enrollment,
      certificate: d.certificate ?? cur.certificate,
    } : cur)
  }

  async function toggleLesson(lessonId: string, next: boolean) {
    if (isPreview) {
      // Local only — previewing never writes learner progress.
      setCompletedIds(cur => {
        const n = new Set(cur)
        if (next) n.add(lessonId)
        else n.delete(lessonId)
        return n
      })
      return
    }
    setPendingId(lessonId)
    const prev = new Set(completedIds)
    const optimistic = new Set(completedIds)
    if (next) optimistic.add(lessonId)
    else optimistic.delete(lessonId)
    setCompletedIds(optimistic)

    try {
      const res = await fetch(`/api/student/programs/${slug}/lessons/${lessonId}`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ completed: next }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error ?? "Failed to update progress.")
      setCompletedIds(new Set<string>(d.completedIds))
      setData(cur => cur ? {
        ...cur,
        enrollment: { ...cur.enrollment, status: d.enrollment.status, completedAt: d.enrollment.completedAt },
        certificate: d.certificate ?? cur.certificate,
      } : cur)
    } catch {
      setCompletedIds(prev) // revert optimistic update on failure
    } finally {
      setPendingId(null)
    }
  }

  return {
    data, loading, error,
    completedIds, passedQuizIds, pendingId,
    answerQuiz, onAssignmentSubmitted, toggleLesson,
  }
}

/** Remember the lesson on screen, so the course home can offer "Continue
 *  where you left off". Learners only; a preview records nothing. */
export function useRememberLesson(slug: string, lessonId: string | null, isPreview: boolean) {
  useEffect(() => {
    if (isPreview || !lessonId) return
    fetch(`/api/student/programs/${slug}/lessons/${lessonId}`, { method: "POST" }).catch(() => {})
  }, [isPreview, lessonId, slug])
}
