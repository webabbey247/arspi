"use client"

import { inputCls, type DocumentBlock } from "./types"

export default function DocumentBlockEditor({ block, onChange }: { block: DocumentBlock; onChange: (b: DocumentBlock) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={block.title}
        onChange={e => onChange({ ...block, title: e.target.value })}
        className={inputCls}
        placeholder="Document title (e.g. Course Reading Material)"
      />
      <input
        value={block.url}
        onChange={e => onChange({ ...block, url: e.target.value })}
        className={inputCls}
        placeholder="https://docs.google.com/... or https://dropbox.com/..."
      />
      <p className="text-[11px] text-[#8A90A6]">Supports Google Docs, Google Sheets, Dropbox, OneDrive and similar sharing links.</p>
    </div>
  )
}
