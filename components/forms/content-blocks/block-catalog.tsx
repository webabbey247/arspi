"use client"

import { uid, type ContentBlock } from "./types"

// ── Block type metadata ───────────────────────────────────────────────────────

export const BLOCK_TYPES: {
  type:    ContentBlock["type"]
  label:   string
  icon:    React.ReactNode
  create:  () => ContentBlock
}[] = [
  {
    type:  "text",
    label: "Text Editor",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
    create: () => ({ id: uid(), type: "text", content: "" }),
  },
  {
    type:  "video",
    label: "Video Block",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>,
    create: () => ({ id: uid(), type: "video", url: "", caption: "" }),
  },
  {
    type:  "image",
    label: "Image Block",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
    create: () => ({ id: uid(), type: "image", url: "", caption: "" }),
  },
  {
    type:  "diagram",
    label: "Diagram",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M6.5 8v5a3 3 0 0 0 3 3h4.5"/></svg>,
    create: () => ({ id: uid(), type: "diagram", code: "", caption: "" }),
  },
  {
    type:  "document",
    label: "Document",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
    create: () => ({ id: uid(), type: "document", url: "", title: "" }),
  },
  {
    type:  "pdf",
    label: "PDF",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h1a2 2 0 0 0 0-4H9v6"/><path d="M14 13h2"/><path d="M14 17h2"/><path d="M14 9h1"/></svg>,
    create: () => ({ id: uid(), type: "pdf", url: "", title: "", fileName: "", fileSize: "" }),
  },
  {
    type:  "quiz",
    label: "Quiz",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>,
    create: () => ({ id: uid(), type: "quiz", question: "", options: ["", ""], correctIndex: 0 }),
  },
  {
    type:  "questionnaire",
    label: "Questionnaire",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    create: () => ({ id: uid(), type: "questionnaire", title: "", questions: [""] }),
  },
  {
    type:  "survey",
    label: "Survey / Form",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="7" y1="8" x2="9" y2="8"/><line x1="7" y1="12" x2="9" y2="12"/><line x1="12" y1="8" x2="17" y2="8"/><line x1="12" y1="12" x2="17" y2="12"/></svg>,
    create: () => ({ id: uid(), type: "survey", url: "", title: "" }),
  },
  {
    type:  "assignment",
    label: "Assignment",
    icon:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
    create: () => ({ id: uid(), type: "assignment", title: "", instructions: "", submissionType: "text", dueInDays: "", points: "" }),
  },
]
