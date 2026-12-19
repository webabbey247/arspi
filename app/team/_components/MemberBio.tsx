import * as React from "react"
import RichTextView from "@/components/ui/RichTextView"

/** Short bio, cut to a few lines with a toggle when there is more to read. */
export default function MemberBio({ name, description }: { name: string; description: string | null }) {
  const id  = React.useId()
  const box = React.useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = React.useState(false)
  const [isLong, setIsLong]     = React.useState(false)

  // Whether the text is cut off depends on the column width, so re-measure
  // when that changes. Expanded text is never cut off, so skip it then.
  React.useEffect(() => {
    const el = box.current
    if (!el || expanded) return
    const observer = new ResizeObserver(() => setIsLong(el.scrollHeight > el.clientHeight + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [expanded])

  if (!description) return null
  return (
    <div className="mt-3">
      <div ref={box} id={id} className={expanded ? undefined : "line-clamp-3"}>
        <RichTextView
          value={description}
          className="font-body text-[0.8125rem] leading-relaxed text-slate-500 break-words [&_*]:text-inherit [&_p]:text-[length:inherit] [&_p]:leading-relaxed"
        />
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          aria-expanded={expanded}
          aria-controls={id}
          aria-label={`${expanded ? "Read less" : "Read more"} about ${name}`}
          className="mt-1 py-1 font-body text-[0.8125rem] font-medium text-[#0474C4] hover:underline underline-offset-4 cursor-pointer"
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </div>
  )
}
