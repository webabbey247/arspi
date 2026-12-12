"use client"

import { useState } from "react"
import { BLOCK_TYPES } from "./block-catalog"
import { TYPE_COLORS, TYPE_LABELS, type AiExpandContext, type ContentBlock } from "./types"
import TextBlockEditor from "./TextBlockEditor"
import VideoBlockEditor from "./VideoBlockEditor"
import ImageBlockEditor from "./ImageBlockEditor"
import DiagramBlockEditor from "./DiagramBlockEditor"
import DocumentBlockEditor from "./DocumentBlockEditor"
import PdfBlockEditor from "./PdfBlockEditor"
import QuizBlockEditor from "./QuizBlockEditor"
import QuestionnaireBlockEditor from "./QuestionnaireBlockEditor"
import SurveyBlockEditor from "./SurveyBlockEditor"
import AssignmentBlockEditor from "./AssignmentBlockEditor"

// ── Single block card ─────────────────────────────────────────────────────────

export default function BlockCard({
  block,
  index,
  total,
  onChange,
  onRemove,
  onMove,
  aiContext,
}: {
  block:    ContentBlock
  index:    number
  total:    number
  onChange: (b: ContentBlock) => void
  onRemove: () => void
  onMove:   (dir: -1 | 1) => void
  aiContext?: AiExpandContext
}) {
  const [collapsed, setCollapsed] = useState(false)
  const meta = BLOCK_TYPES.find(bt => bt.type === block.type)!

  return (
    <div className="border border-[#DFE2ED] rounded-[10px] bg-white overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 bg-[#FAFAFF] border-b border-[#DFE2ED]">
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-[6px] flex items-center justify-center border text-[10px] ${TYPE_COLORS[block.type]}`}>
            {meta.icon}
          </span>
          <span className="text-[11px] font-bold text-[#69708A] uppercase tracking-wide">{TYPE_LABELS[block.type]}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="18 15 12 9 6 15"/></svg>
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(c => !c)}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-[#DFE2ED] cursor-pointer transition-colors"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{ transform: collapsed ? "rotate(-90deg)" : undefined, transition: "transform 0.15s" }}><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="w-6 h-6 flex items-center justify-center rounded text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer transition-colors"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-3 py-3">
          {block.type === "text"          && <TextBlockEditor          block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
          {block.type === "video"         && <VideoBlockEditor         block={block} onChange={b => onChange(b)} />}
          {block.type === "image"         && <ImageBlockEditor         block={block} onChange={b => onChange(b)} />}
          {block.type === "diagram"       && <DiagramBlockEditor       block={block} onChange={b => onChange(b)} />}
          {block.type === "document"      && <DocumentBlockEditor      block={block} onChange={b => onChange(b)} />}
          {block.type === "pdf"           && <PdfBlockEditor           block={block} onChange={b => onChange(b)} />}
          {block.type === "quiz"          && <QuizBlockEditor          block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
          {block.type === "questionnaire" && <QuestionnaireBlockEditor block={block} onChange={b => onChange(b)} />}
          {block.type === "survey"        && <SurveyBlockEditor        block={block} onChange={b => onChange(b)} />}
          {block.type === "assignment"    && <AssignmentBlockEditor    block={block} onChange={b => onChange(b)} aiContext={aiContext} />}
        </div>
      )}
    </div>
  )
}
