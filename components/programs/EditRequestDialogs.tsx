"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { X } from "lucide-react"

export type EditRequestSummary = {
  id:           string
  kind:         "MINOR" | "MAJOR" | "FULL"
  status:       "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED"
  decisionNote: string | null
  submittedAt:  string | null
}

export type StartedRevision = {
  id: string; kind: EditRequestSummary["kind"]; content: Record<string, unknown>
  status?: EditRequestSummary["status"]; decisionNote?: string | null; submittedAt?: string | null
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])
}

function Shell({ title, subtitle, onClose, children, footer }: {
  title: string; subtitle: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#171C35]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-req-title">
      <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id="edit-req-title" className="text-[16px] font-extrabold text-white">{title}</h2>
            <p className="text-[12px] text-white/75 mt-0.5 truncate">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-5 space-y-3 overflow-y-auto">{children}</div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[#DFE2ED] bg-[#FAFAFF] shrink-0">{footer}</div>
      </div>
    </div>
  )
}

const cancelBtn = "px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-white cursor-pointer"
const primaryBtn = "px-5 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer"

/**
 * Request edit on a live programme with active learners. Minor (wording
 * only) is the one choice available; Major is shown but disabled so the
 * instructor knows why structural changes aren't possible right now.
 */
export function RequestEditDialog({ program, current, onClose, onStarted }: {
  program: { id: string; title: string; activeLearners: number }
  /** The open request being continued, if any: its type is preselected. */
  current?: EditRequestSummary | null
  onClose: () => void
  onStarted: (revision: StartedRevision) => void
}) {
  useEscape(onClose)
  const [busy, setBusy] = useState(false)
  const majorBlocked = program.activeLearners > 0
  const [kind, setKind] = useState<"MINOR" | "MAJOR">(
    majorBlocked ? "MINOR" : current ? (current.kind === "MINOR" ? "MINOR" : "MAJOR") : "MAJOR",
  )

  async function start() {
    setBusy(true)
    const res = await fetch(`/api/instructor/programs/${program.id}/revision`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: majorBlocked ? "MINOR" : kind }),
    })
    const d = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok || !d.revision) return toast.error(d.error ?? "Could not start the edit request.")
    onStarted(d.revision)
  }

  const learners = `${program.activeLearners} active or paid learner${program.activeLearners === 1 ? " is" : "s are"} tied to this programme`
  const option = (value: "MINOR" | "MAJOR", label: string, desc: string, disabled = false, why?: string) => (
    <label className={`flex gap-3 p-3.5 rounded-[12px] border transition-colors ${disabled ? "border-[#EEF0F6] bg-[#FAFAFB] opacity-60 cursor-not-allowed" : kind === value ? "border-[#6655DF] bg-[#F7F5FF] cursor-pointer" : "border-[#DFE2ED] hover:border-[#B9B0F2] cursor-pointer"}`}>
      <input type="radio" name="edit-kind" value={value} checked={kind === value} disabled={disabled}
        onChange={() => setKind(value)} className="mt-1 accent-[#6655DF]" />
      <span className="min-w-0">
        <span className="block text-[14px] font-bold text-[#171C35]">{label}</span>
        <span className="block text-[12.5px] text-[#69708A] mt-0.5">{desc}</span>
        {why && <span className="block text-[12px] font-semibold text-amber-700 mt-1.5">{why}</span>}
      </span>
    </label>
  )

  return (
    <Shell title={current ? "Continue edit request" : "Request edit"} subtitle={program.title} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={cancelBtn}>Cancel</button>
        <button type="button" onClick={start} disabled={busy} className={primaryBtn}>
          {busy ? "Opening…" : current ? "Continue editing" : "Start editing"}
        </button>
      </>}>
      <p className="text-[13.5px] text-[#69708A]">
        {current
          ? "You have a draft edit in progress. Confirm the type of edit, or switch it, then carry on editing."
          : "This programme is live. Your changes are kept as a draft copy, and the live version stays as it is until an administrator approves them."}
      </p>
      {current && majorBlocked && current.kind !== "MINOR" && (
        <p className="text-[12.5px] font-semibold text-amber-700">
          Learners have joined since you started, so this request can now only be a minor edit.
        </p>
      )}
      <div className="space-y-2" role="radiogroup" aria-label="Type of edit">
        {option("MINOR", "Minor edit", "Spelling and wording fixes. Modules, lessons, quizzes, assignments and settings stay as they are.")}
        {option("MAJOR", "Major edit", "Structural changes: adding, removing or reordering modules and lessons, changing quizzes, assignments, grading or settings.",
          majorBlocked, majorBlocked ? `Not available: ${learners}. Structural changes would affect their progress and marks.` : undefined)}
      </div>
    </Shell>
  )
}

/** Sends an edit request to the administrators. Lists what to undo when a
 *  minor edit turns out to change more than wording. */
export function SubmitEditDialog({ program, revision, onClose, onDone }: {
  program: { id: string; title: string }
  revision: EditRequestSummary
  onClose: () => void
  onDone: () => void
}) {
  useEscape(onClose)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ error: string; items: string[] } | null>(null)

  async function submit() {
    setBusy(true); setProblem(null)
    const res = await fetch(`/api/instructor/programs/${program.id}/revision`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revisionId: revision.id, action: "submit", note: note.trim() || undefined }),
    })
    const d = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      if (Array.isArray(d.problems) && d.problems.length) return setProblem({ error: d.error, items: d.problems })
      return toast.error(d.error ?? "Could not submit the edit request.")
    }
    toast.success("Edit request submitted. The administrators have been notified.")
    onDone()
  }

  return (
    <Shell title="Submit edit for review" subtitle={program.title} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={cancelBtn}>Cancel</button>
        <button type="button" onClick={submit} disabled={busy} className={primaryBtn}>{busy ? "Submitting…" : "Submit for review"}</button>
      </>}>
      <p className="text-[13.5px] text-[#69708A]">
        An administrator will compare your changes with the live programme. Nothing changes for learners until it&apos;s approved.
        {revision.kind === "MINOR" && " As a minor edit, only wording changes can go through."}
      </p>
      {revision.status === "CHANGES_REQUESTED" && revision.decisionNote && (
        <div className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.4px] text-amber-800">The administrator asked for changes</p>
          <p className="text-[13px] text-amber-900 mt-1 whitespace-pre-line">{revision.decisionNote}</p>
        </div>
      )}
      {problem && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5" role="alert">
          <p className="text-[13px] font-semibold text-red-700">{problem.error}</p>
          <ul className="list-disc pl-5 mt-1.5 space-y-0.5 text-[12.5px] text-red-700">
            {problem.items.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </div>
      )}
      <div>
        <label htmlFor="edit-note" className="block text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px] mb-1">
          What did you change? <span className="normal-case tracking-normal font-normal">(optional)</span>
        </label>
        <textarea id="edit-note" rows={4} maxLength={2000} value={note} onChange={e => setNote(e.target.value)}
          placeholder="For example: fixed typos in Module 2 and reworded the final project brief."
          className="w-full px-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded-[10px] outline-none focus:border-[#6655DF] resize-y" />
      </div>
    </Shell>
  )
}
