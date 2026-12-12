"use client"

import RichTextEditor from "@/components/ui/RichTextEditor"

/**
 * The text editor used inside content blocks.
 *
 * Delegates to the shared RichTextEditor rather than carrying a reduced
 * toolbar of its own. It previously offered bold, italic and a bullet list —
 * no headings, no links, no numbered lists, no quote — which meant lesson
 * prose was the least capable text in the product despite being the text
 * learners actually read. One editor, one toolbar, one place to change it.
 */
export default function MiniRTE({
  value, onChange, placeholder, onAiExpand,
}: {
  value:       string
  onChange:    (v: string) => void
  placeholder?: string
  /** Opens the shared AI builder modal — loading and error state live there,
   *  not here. */
  onAiExpand?: () => void
}) {
  return (
    <RichTextEditor
      value={value}
      onChange={onChange}
      placeholder={placeholder ?? "Write content…"}
      minHeight={160}
      toolbarExtra={onAiExpand && (
        <button
          type="button"
          onClick={onAiExpand}
          className="mt-0.5 flex shrink-0 items-center gap-1 rounded-[6px] px-2 py-1 text-[10.5px] font-semibold text-[#6655DF] transition-colors hover:bg-[#6655DF]/10 cursor-pointer"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>
          {value.trim() ? "Expand with AI" : "Write with AI"}
        </button>
      )}
    />
  )
}
