"use client"

import { cn } from "@/lib/utils"
import { SPEEDS, useReadAloud } from "./useReadAloud"

const btn = "inline-flex items-center justify-center h-8 min-w-8 px-2 rounded-[8px] text-[12px] font-semibold text-[#2C2368] hover:bg-[#EEECFF] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"

const I = {
  play:  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4" /></svg>,
  pause: <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>,
  stop:  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>,
  back:  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="19 20 9 12 19 4 19 20" /><rect x="5" y="4" width="2.5" height="16" rx="1" /></svg>,
  fwd:   <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 4 15 12 5 20 5 4" /><rect x="16.5" y="4" width="2.5" height="16" rx="1" /></svg>,
  ear:   <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>,
}

/** "Listen to this lesson": reads the lesson text aloud in the browser's own
 *  voice. Hidden where the browser has no speech support. */
export default function ListenBar({ contentRef, lessonId }: {
  contentRef: React.RefObject<HTMLElement | null>
  lessonId:   string
}) {
  const { supported, state, rate, position, play, pause, stop, skip, changeRate } = useReadAloud(contentRef, lessonId)
  if (!supported) return null
  const active = state !== "idle"

  return (
    <div data-no-listen className="flex items-center gap-1.5 flex-wrap rounded-[12px] border border-[#DFE2ED] bg-white px-2.5 py-2">
      {active ? (
        <>
          <button type="button" className={btn} onClick={() => skip(-1)} disabled={position.index === 0} aria-label="Previous paragraph">{I.back}</button>
          {state === "playing"
            ? <button type="button" className={btn} onClick={pause} aria-label="Pause">{I.pause}</button>
            : <button type="button" className={btn} onClick={play} aria-label="Resume">{I.play}</button>}
          <button type="button" className={btn} onClick={() => skip(1)} disabled={position.index >= position.total - 1} aria-label="Next paragraph">{I.fwd}</button>
          <button type="button" className={btn} onClick={stop} aria-label="Stop">{I.stop}</button>
          <span className="text-[11.5px] text-[#69708A] ml-1 tabular-nums" aria-live="polite">
            {state === "paused" ? "Paused" : "Reading"} · {position.index + 1} of {position.total}
          </span>
        </>
      ) : (
        <button type="button" onClick={play} className={cn(btn, "gap-2 px-3 text-[12.5px] text-[#6655DF]")}>
          {I.ear} Listen to this lesson
        </button>
      )}
      <label className="ml-auto flex items-center gap-1.5 text-[11.5px] text-[#69708A]">
        Speed
        <select
          value={rate} onChange={e => changeRate(Number(e.target.value))}
          className="h-7 rounded-[7px] border border-[#DFE2ED] bg-white px-1.5 text-[12px] text-[#171C35] cursor-pointer"
        >
          {SPEEDS.map(s => <option key={s} value={s}>{s}×</option>)}
        </select>
      </label>
    </div>
  )
}
