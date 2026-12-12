"use client"

import { inputCls, type VideoBlock } from "./types"

export default function VideoBlockEditor({ block, onChange }: { block: VideoBlock; onChange: (b: VideoBlock) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={block.url}
        onChange={e => onChange({ ...block, url: e.target.value })}
        className={inputCls}
        placeholder="https://youtu.be/... or https://vimeo.com/..."
      />
      <input
        value={block.caption}
        onChange={e => onChange({ ...block, caption: e.target.value })}
        className={inputCls}
        placeholder="Caption (optional)"
      />
    </div>
  )
}
