"use client"

import { useState, useRef } from "react"
import { useUploadThing } from "@/lib/uploadthing-client"
import { inputCls, type PdfBlock } from "./types"

export default function PdfBlockEditor({ block, onChange }: { block: PdfBlock; onChange: (b: PdfBlock) => void }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError]         = useState("")
  const { startUpload }           = useUploadThing("pdfUploader")
  const inputRef                  = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError("")

    if (file.size > 25 * 1024 * 1024) {
      setError("File exceeds 25 MB limit.")
      if (inputRef.current) inputRef.current.value = ""
      return
    }

    setUploading(true)
    try {
      const res = await startUpload([file])
      if (res?.[0]?.url) {
        onChange({
          ...block,
          url:      res[0].url,
          fileName: file.name,
          fileSize: (file.size / (1024 * 1024)).toFixed(2) + " MB",
        })
      }
    } catch {
      setError("Upload failed. Please try again.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="PDF title (e.g. Module Handbook)"
      />

      {block.url ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[10px] border border-[#DFE2ED] bg-[#FAFAFF]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#171C35] truncate">{block.fileName || "PDF File"}</p>
              {block.fileSize && <p className="text-[11px] text-[#8A90A6]">{block.fileSize}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...block, url: "", fileName: "", fileSize: "" })}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#8A90A6] hover:bg-red-50 hover:text-red-500 shrink-0 cursor-pointer transition-colors"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-[10px] text-[13px] font-semibold border border-dashed border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          {uploading ? "Uploading…" : "Upload PDF (max 25 MB)"}
        </button>
      )}

      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={handleFile} />
    </div>
  )
}
