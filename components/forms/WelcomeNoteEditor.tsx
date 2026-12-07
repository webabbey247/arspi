"use client"

import RichTextEditor from "@/components/ui/RichTextEditor"

function wordCount(html: string): number {
  const text = html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim()
  return text ? text.split(/\s+/).length : 0
}

/**
 * The programme's welcome note, shown at the top of the learner's course
 * home. Same rich-text editor as lesson text blocks. The 150–300 word range
 * is guidance only: nothing stops a longer or shorter note from saving.
 */
export default function WelcomeNoteEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const words = wordCount(value ?? "")
  const inRange = words >= 150 && words <= 300
  return (
    <div>
      <RichTextEditor
        value={value ?? ""}
        onChange={onChange}
        placeholder="Welcome learners: who the course is for, how it's organised, and what to do first…"
        minHeight={200}
      />
      <p className="mt-1.5 text-[11.5px] text-[#8A90A6]">
        150 to 300 words.{" "}
        {words > 0 && (
          <span className={inRange ? "text-emerald-600 font-semibold" : "text-[#69708A] font-semibold"}>
            {words} word{words === 1 ? "" : "s"} so far.
          </span>
        )}
      </p>
    </div>
  )
}
