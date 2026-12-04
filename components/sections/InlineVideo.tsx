"use client"

import * as React from "react"
import { Play } from "lucide-react"

/**
 * A video that plays in its place on the page, with normal controls (full
 * screen is the visitor's choice). Pass `children` to show a cover with a play
 * button until it's started; otherwise the poster shows.
 *
 * The browser's download button and right-click "Save video" are removed. That
 * deters saving; it can't stop someone technical, because the browser has to
 * receive the file to play it.
 */
export default function InlineVideo({ src, title, poster, children }: {
  src: string
  title: string
  poster?: string
  children?: React.ReactNode
}) {
  const ref = React.useRef<HTMLVideoElement>(null)
  const [started, setStarted] = React.useState(!children)

  function start() {
    setStarted(true)
    // Called inside the click itself: Safari refuses sound otherwise.
    ref.current?.play().catch(() => { /* the controls are there to retry */ })
    ref.current?.focus({ preventScroll: true })
  }

  return (
    <div className="relative w-full aspect-video">
      <video
        ref={ref}
        src={src}
        poster={poster}
        controls={started}
        controlsList="nodownload"
        onContextMenu={e => e.preventDefault()}
        // Two videos share the homepage; don't let them talk over each other.
        onPlay={e => {
          document.querySelectorAll<HTMLVideoElement>("video[data-inline-video]")
            .forEach(v => { if (v !== e.currentTarget) v.pause() })
        }}
        data-inline-video
        playsInline
        preload={children ? "none" : "metadata"}
        tabIndex={started ? 0 : -1}
        aria-label={title}
        className="w-full h-full rounded-sm block bg-[#071639] object-contain [-webkit-touch-callout:none]"
      >
        Your browser can&apos;t play this video.
      </video>

      {!started && (
        <div className="absolute inset-0">
          {children}
          <button
            type="button"
            onClick={start}
            aria-label={`Play video: ${title}`}
            className="group absolute inset-0 grid place-items-center cursor-pointer rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0474C4]"
          >
            <span className="relative grid place-items-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/95 text-[#0474C4] shadow-[0_12px_40px_rgba(6,13,20,0.35)] transition-transform duration-300 group-hover:scale-110">
              <span className="absolute inset-0 rounded-full bg-white/60 animate-ping motion-reduce:animate-none" aria-hidden />
              <Play className="relative w-7 h-7 sm:w-8 sm:h-8 translate-x-0.5 fill-current" aria-hidden />
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
