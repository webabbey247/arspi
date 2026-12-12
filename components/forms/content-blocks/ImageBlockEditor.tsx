"use client"

import Image from "next/image"
import { useImageUpload } from "@/hooks/useImageUpload"
import { inputCls, type ImageBlock } from "./types"

export default function ImageBlockEditor({ block, onChange }: { block: ImageBlock; onChange: (b: ImageBlock) => void }) {
  const { uploading, pick, input } = useImageUpload(url => onChange({ ...block, url }))

  return (
    <div className="space-y-2">
      {block.url ? (
        <div className="relative w-full h-36 rounded-[10px] overflow-hidden border border-[#DFE2ED] bg-[#F5F6FB]">
          <Image src={block.url} alt="block" fill className="object-cover" />
          <button
            type="button"
            onClick={() => onChange({ ...block, url: "" })}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={pick}
          disabled={uploading}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[10px] text-[13px] font-semibold border border-dashed border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          {uploading ? "Uploading…" : "Upload image"}
        </button>
      )}
      <input
        value={block.caption}
        onChange={e => onChange({ ...block, caption: e.target.value })}
        className={inputCls}
        placeholder="Caption (optional)"
      />
      {input}
    </div>
  )
}
