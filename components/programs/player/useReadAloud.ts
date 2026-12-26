"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { lessonPassages, pickVoice, speakableChunks, type Passage } from "@/lib/read-aloud"

const noSubscribe = () => () => {}
const browserCanSpeak = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window

export type ReadAloudState = "idle" | "playing" | "paused"
export const SPEEDS = [0.75, 1, 1.25, 1.5] as const

/** Reads the lesson inside `rootRef` with the browser's own voice: nothing is
 *  sent to any outside service. Highlights and scrolls to the passage being
 *  read. Stops when `resetKey` (the lesson) changes or the page closes. */
export function useReadAloud(rootRef: React.RefObject<HTMLElement | null>, resetKey: string) {
  // False on the server and in browsers without speech, so the bar never flashes.
  const supported = useSyncExternalStore(noSubscribe, browserCanSpeak, () => false)
  const [state, setState]         = useState<ReadAloudState>("idle")
  const [rate, setRate]           = useState<number>(1)
  const [position, setPosition]   = useState({ index: 0, total: 0 })

  // Live values the speech callbacks read; a run id makes callbacks from a
  // cancelled run do nothing.
  const passages = useRef<Passage[]>([])
  const run      = useRef(0)
  const rateRef  = useRef(rate)
  const current  = useRef<HTMLElement | null>(null)

  const mark = (el: HTMLElement | null) => {
    current.current?.removeAttribute("data-listening")
    current.current = el
    if (el) {
      el.setAttribute("data-listening", "")
      el.scrollIntoView({ block: "center", behavior: "smooth" })
    }
  }

  const stop = useCallback(() => {
    run.current++
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel()
    mark(null)
    setState("idle")
    setPosition(p => ({ ...p, index: 0 }))
  }, [])

  const speakFrom = useCallback((index: number) => {
    const synth = window.speechSynthesis
    const id = ++run.current
    synth.cancel()
    const voice = pickVoice(synth.getVoices())

    const next = (i: number) => {
      if (id !== run.current) return
      const passage = passages.current[i]
      if (!passage) { mark(null); setState("idle"); setPosition(p => ({ ...p, index: 0 })); return }
      mark(passage.el)
      setPosition({ index: i, total: passages.current.length })
      const chunks = speakableChunks(passage.text)
      chunks.forEach((text, c) => {
        const u = new SpeechSynthesisUtterance(text)
        if (voice) { u.voice = voice; u.lang = voice.lang } else u.lang = "en-US"
        u.rate = rateRef.current
        if (c === chunks.length - 1) u.onend = () => next(i + 1)
        u.onerror = e => { if (e.error !== "interrupted" && e.error !== "canceled") next(i + 1) }
        synth.speak(u)
      })
    }
    setState("playing")
    next(index)
  }, [])

  const play = useCallback(() => {
    const synth = window.speechSynthesis
    if (state === "paused") { synth.resume(); setState("playing"); return }
    passages.current = rootRef.current ? lessonPassages(rootRef.current) : []
    if (passages.current.length === 0) return
    speakFrom(0)
  }, [state, rootRef, speakFrom])

  const pause = useCallback(() => { window.speechSynthesis.pause(); setState("paused") }, [])

  /** Skip back or forward one passage. */
  const skip = useCallback((by: number) => {
    const to = Math.min(Math.max(position.index + by, 0), passages.current.length - 1)
    if (state !== "idle" && to >= 0) speakFrom(to)
  }, [position.index, state, speakFrom])

  /** A new speed applies from the current passage. */
  const changeRate = useCallback((r: number) => {
    rateRef.current = r
    setRate(r)
    if (state === "playing") speakFrom(position.index)
  }, [state, position.index, speakFrom])

  useEffect(() => {
    // Voices load asynchronously in some browsers; asking early starts that.
    if (browserCanSpeak()) window.speechSynthesis.getVoices()
  }, [])

  // A different lesson, or leaving the page: stop reading.
  useEffect(() => stop, [resetKey, stop])

  return { supported, state, rate, position, play, pause, stop, skip, changeRate }
}
