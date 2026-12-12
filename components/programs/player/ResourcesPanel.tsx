import { Icon } from "./icons"
import type { Chapter, ResourceItem } from "./types"

/** Downloadables gathered across every unlocked section — the lock rules that
 *  govern the rail have to govern this list too, or it becomes a side door. */
export function collectResources(chapters: Chapter[], chapterUnlocked: boolean[]): ResourceItem[] {
  return chapters.flatMap((chapter, ci) =>
    chapterUnlocked[ci]
      ? (chapter.lessons ?? []).flatMap(lesson =>
          (lesson.blocks ?? [])
            .filter((b): b is ResourceItem["block"] =>
              b.type === "pdf" || b.type === "document" || b.type === "survey")
            .map(b => ({ block: b, chapter: chapter.title, lesson: lesson.title })))
      : []
  )
}

/** The Resources tab: every download in the unlocked sections. */
export default function ResourcesPanel({ resources }: { resources: ResourceItem[] }) {
  return (
    <div>
      <h3 className="text-[15px] font-extrabold text-[#171C35]">Downloads & resources</h3>
      <p className="text-[12.5px] text-[#69708A] mt-1 mb-4">
        Everything attached to the sections you&apos;ve unlocked so far.
      </p>
      {resources.length === 0 ? (
        <p className="text-[13px] text-[#8A90A6] py-10 text-center">
          No downloads in the sections you&apos;ve unlocked yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {resources.map(({ block, chapter, lesson }, i) => {
            const title = block.title || "Untitled"
            return (
              <li key={`${block.id}-${i}`}>
                <a
                  href={block.url}
                  target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-[12px] border border-[#DFE2ED] bg-white px-3.5 py-3 hover:border-[#6655DF] transition-colors no-underline"
                >
                  <span className="w-9 h-9 rounded-[9px] bg-[#EEECFF] text-[#6655DF] flex items-center justify-center shrink-0 text-[10px] font-bold uppercase">
                    {block.type === "pdf" ? "PDF" : block.type === "survey" ? "FORM" : "DOC"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-[#171C35] truncate">{title}</span>
                    <span className="block text-[11px] text-[#8A90A6] truncate mt-0.5">
                      {chapter} · {lesson}
                      {block.type === "pdf" && block.fileSize ? ` · ${block.fileSize}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-[#8A90A6]">{Icon.download}</span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
