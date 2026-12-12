"use client"

import Image from "next/image"
import { useImageUpload } from "@/hooks/useImageUpload"

/** The standard admin image field: a full-width preview with a remove
 *  button, and a dashed "Upload {label}" button. Removing sets "". */
export default function ImageUploadField({
  value, onChange, label = "image", height = "h-32",
}: {
  value:    string | null | undefined
  onChange: (url: string) => void
  /** Lower-case noun for the alt text and button, e.g. "cover image". */
  label?:   string
  /** Tailwind height class for the preview. */
  height?:  string
}) {
  const { uploading, pick, input } = useImageUpload(onChange)

  return (
    <div className="flex flex-col gap-2">
      {value && (
        <div className={`relative w-full ${height} rounded-[10px] overflow-hidden border border-[#DFE2ED]`}>
          <Image src={value} alt={label} fill className="object-cover" />
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Remove ${label}`}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={pick}
        disabled={uploading}
        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[10px] text-[13px] font-semibold border border-dashed border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        {uploading ? "Uploading…" : value ? `Replace ${label}` : `Upload ${label}`}
      </button>
      {input}
    </div>
  )
}
