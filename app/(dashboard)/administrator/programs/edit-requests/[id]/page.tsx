"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { X } from "lucide-react"
import { AdminButton, Panel, Pill } from "@/components/admin/AdminKit"
import { STATUS_PILL, KIND_TEXT, type RevisionRowKind, type RevisionRowStatus } from "@/components/admin/edit-request-labels"
import { InlineSkeleton } from "@/components/ui/skeleton"
import {
  changedFields, curriculumTree, wordDiff,
  type DiffSeg, type KeyChange, type ModuleNode, type NodeStatus,
} from "@/lib/program-diff"
import type { ProgramContent } from "@/lib/program-edit"

type Review = {
  id: string
  kind: RevisionRowKind
  status: RevisionRowStatus
  note: string | null
  submittedAt: string | null
  decidedAt: string | null
  decisionNote: string | null
  course: { id: string; title: string; slug: string; status: string }
  author: { name: string; email: string } | null
  reviewer: { name: string } | null
  content: ProgramContent
  baseContent: ProgramContent
  liveContent: ProgramContent | null
  liveChangedSince: boolean
  check: { ok: boolean; problems: string[]; minorOnly: boolean; activeLearners?: number }
}

const fmt = (d: string | null) => d
  ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
  : "—"

// ── Diff rendering ───────────────────────────────────────────────────────────

function Segs({ segs, side }: { segs: DiffSeg[]; side: "before" | "after" }) {
  return (
    <p className="text-[13px] leading-relaxed text-[#171C35] whitespace-pre-wrap wrap-break-word">
      {segs.map((s, i) => {
        if (s.type === "same") return <span key={i}>{s.text}</span>
        if (side === "before" && s.type === "del") {
          return <del key={i} className="bg-red-100 text-red-800 decoration-red-400 rounded-[3px] px-0.5">{s.text}</del>
        }
        if (side === "after" && s.type === "add") {
          return <ins key={i} className="bg-emerald-100 text-emerald-900 no-underline rounded-[3px] px-0.5">{s.text}</ins>
        }
        return null
      })}
    </p>
  )
}

/** Before and after side by side, changed words highlighted. */
function SideBySide({ before, after }: { before: string; after: string }) {
  const segs = useMemo(() => wordDiff(before, after), [before, after])
  return (
    <div className="grid md:grid-cols-2 gap-2">
      <div className="rounded-[10px] border border-red-100 bg-red-50/40 px-3 py-2 min-w-0">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-red-700 mb-1">Live now</p>
        {before ? <Segs segs={segs} side="before" /> : <p className="text-[13px] italic text-[#8A90A6]">Empty</p>}
      </div>
      <div className="rounded-[10px] border border-emerald-100 bg-emerald-50/40 px-3 py-2 min-w-0">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-emerald-700 mb-1">Proposed</p>
        {after ? <Segs segs={segs} side="after" /> : <p className="text-[13px] italic text-[#8A90A6]">Empty</p>}
      </div>
    </div>
  )
}

function KeyChanges({ changes }: { changes: KeyChange[] }) {
  if (!changes.length) return null
  return (
    <div className="space-y-3 mt-2">
      {changes.map((c, i) => (
        <div key={i}>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#69708A] mb-1">{c.key}</p>
          <SideBySide before={c.before} after={c.after} />
        </div>
      ))}
    </div>
  )
}

const STATUS_STYLE: Record<NodeStatus, { label: string; cls: string }> = {
  same:    { label: "",        cls: "" },
  changed: { label: "Changed", cls: "bg-amber-50 text-amber-700" },
  added:   { label: "Added",   cls: "bg-emerald-50 text-emerald-700" },
  removed: { label: "Removed", cls: "bg-red-50 text-red-700" },
  moved:   { label: "Moved",   cls: "bg-sky-50 text-sky-700" },
}
function Mark({ status, from, to }: { status: NodeStatus; from?: number; to?: number }) {
  if (status === "same") return null
  const s = STATUS_STYLE[status]
  return (
    <span className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-[0.06em] ${s.cls}`}>
      {s.label}{status === "moved" && from && to ? ` ${from} → ${to}` : ""}
    </span>
  )
}

function CurriculumDiff({ tree, showAll }: { tree: ModuleNode[]; showAll: boolean }) {
  const modules = showAll ? tree : tree.filter(m => m.status !== "same")
  if (!modules.length) return <p className="text-[13px] text-[#69708A]">No changes to the curriculum.</p>
  return (
    <ol className="space-y-3">
      {modules.map(m => {
        const lessons = showAll ? m.lessons : m.lessons.filter(l => l.status !== "same")
        return (
          <li key={m.id} className={`rounded-[12px] border ${m.status === "removed" ? "border-red-200 bg-red-50/30" : m.status === "added" ? "border-emerald-200 bg-emerald-50/30" : "border-[#DFE2ED]"}`}>
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#F0EFFA]">
              <span className={`text-[14px] font-bold text-[#171C35] ${m.status === "removed" ? "line-through" : ""}`}>{m.title}</span>
              <Mark status={m.status} from={m.from} to={m.to} />
            </div>
            <div className="px-4 py-3 space-y-3">
              <KeyChanges changes={m.changes} />
              {lessons.length === 0 && !m.changes.length && <p className="text-[12.5px] text-[#8A90A6]">No lesson changes.</p>}
              {lessons.map(l => {
                const blocks = showAll ? l.blocks : l.blocks.filter(b => b.status !== "same")
                return (
                  <div key={l.id} className="rounded-[10px] bg-[#FAFAFF] border border-[#F0EFFA] px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className={`text-[13px] font-semibold text-[#171C35] ${l.status === "removed" ? "line-through" : ""}`}>{l.title}</span>
                      <Mark status={l.status} from={l.from} to={l.to} />
                    </div>
                    <KeyChanges changes={l.changes} />
                    {blocks.length > 0 && (
                      <ul className="mt-2 space-y-2">
                        {blocks.map(b => (
                          <li key={b.id} className="rounded-[8px] bg-white border border-[#EEF0F6] px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className={`text-[12.5px] text-[#171C35] ${b.status === "removed" ? "line-through" : ""}`}>{b.label}</span>
                              <Mark status={b.status} />
                            </div>
                            <KeyChanges changes={b.changes} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// ── Decision dialog ──────────────────────────────────────────────────────────

type Decision = "approve" | "changes" | "reject"
const DECISION_COPY: Record<Decision, { title: string; body: string; button: string; noteLabel: string; required: boolean }> = {
  approve: {
    title: "Approve and publish these changes",
    body: "The live programme is replaced with the proposed version straight away, and the public page refreshes. The instructor is notified.",
    button: "Approve", noteLabel: "Note to the instructor (optional)", required: false,
  },
  changes: {
    title: "Request changes",
    body: "The request goes back to the instructor to edit and resubmit. The live programme stays as it is.",
    button: "Send back", noteLabel: "What should they change?", required: true,
  },
  reject: {
    title: "Reject this edit",
    body: "The request is closed and the live programme stays as it is. The instructor can start a new request later.",
    button: "Reject", noteLabel: "Reason", required: true,
  },
}

function DecisionDialog({ decision, review, onClose, onDone }: {
  decision: Decision; review: Review; onClose: () => void; onDone: () => void
}) {
  const copy = DECISION_COPY[decision]
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [staleConfirm, setStaleConfirm] = useState(false)
  const [problems, setProblems] = useState<string[]>([])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  async function go() {
    if (copy.required && !note.trim()) return toast.error(decision === "changes" ? "Tell the instructor what to change." : "Give a reason.")
    setBusy(true); setProblems([])
    const res = await fetch(`/api/programs/revisions/${review.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: decision, note: note.trim() || undefined, confirmStale: staleConfirm || undefined }),
    })
    const d = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      if (d.stale) { setStaleConfirm(true); return toast.error(d.error) }
      if (Array.isArray(d.problems) && d.problems.length) setProblems(d.problems)
      return toast.error(d.error ?? "Something went wrong.")
    }
    toast.success(decision === "approve" ? "Approved. The changes are live." : decision === "changes" ? "Sent back to the instructor." : "Edit request rejected.")
    onDone()
  }

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#171C35]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="decision-title">
      <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="decision-title" className="text-[16px] font-extrabold text-white">{copy.title}</h2>
            <p className="text-[12px] text-white/75 mt-0.5 truncate">{review.course.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-5 space-y-3">
          <p className="text-[13.5px] text-[#69708A]">{copy.body}</p>
          {decision === "approve" && (review.liveChangedSince || staleConfirm) && (
            <label className="flex gap-2 items-start rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900 cursor-pointer">
              <input type="checkbox" checked={staleConfirm} onChange={e => setStaleConfirm(e.target.checked)} className="mt-0.5 accent-amber-600" />
              <span>The live programme was changed after this request was started. I understand approving replaces those changes with the proposed version.</span>
            </label>
          )}
          {problems.length > 0 && (
            <ul className="list-disc pl-5 rounded-[10px] border border-red-200 bg-red-50 py-2 pr-3 text-[12.5px] text-red-700 space-y-0.5">
              {problems.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          )}
          <div>
            <label htmlFor="decision-note" className="block text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px] mb-1">{copy.noteLabel}</label>
            <textarea id="decision-note" rows={4} maxLength={2000} value={note} onChange={e => setNote(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded-[10px] outline-none focus:border-[#6655DF] resize-y" />
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[#DFE2ED] bg-[#FAFAFF]">
          <AdminButton variant="secondary" type="button" onClick={onClose}>Cancel</AdminButton>
          <AdminButton
            variant={decision === "reject" ? "danger" : "primary"} type="button" onClick={go}
            disabled={busy || (decision === "approve" && review.liveChangedSince && !staleConfirm)}
          >
            {busy ? "Working…" : copy.button}
          </AdminButton>
        </div>
      </div>
    </div>
  )
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function EditRequestReviewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [review, setReview] = useState<Review | null>(null)
  const [error, setError] = useState("")
  const [decision, setDecision] = useState<Decision | null>(null)
  const [showAll, setShowAll] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch(`/api/programs/revisions/${id}`)
    const d = await r.json().catch(() => ({}))
    return r.ok ? { review: d.revision as Review } : { error: (d.error as string) ?? "Could not load the edit request." }
  }, [id])
  const apply = useCallback((res: { review?: Review; error?: string }) => {
    if (res.review) setReview(res.review)
    else setError(res.error ?? "Could not load the edit request.")
  }, [])
  useEffect(() => {
    let live = true
    load().then(res => { if (live) apply(res) })
    return () => { live = false }
  }, [load, apply])

  // Compare with the live programme: that's what approval replaces. A closed
  // request compares with what was live when it was started instead.
  const open = review?.status === "SUBMITTED" || review?.status === "DRAFT" || review?.status === "CHANGES_REQUESTED"
  const against = review ? (open ? review.liveContent : review.baseContent) : null
  const fields = useMemo(() => review ? changedFields(against, review.content) : [], [review, against])
  const tree = useMemo(() => review ? curriculumTree(against?.curriculum, review.content.curriculum) : [], [review, against])
  const curriculumChanged = tree.some(m => m.status !== "same")

  if (error) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-8 max-w-350 mx-auto">
        <p className="text-[14px] text-red-600">{error}</p>
        <Link href="/administrator/programs/edit-requests" className="text-[13px] font-bold text-[#6655DF]">Back to edit requests</Link>
      </div>
    )
  }
  if (!review) return <div className="px-4 sm:px-6 lg:px-8 py-8 max-w-350 mx-auto"><InlineSkeleton /></div>

  const pill = STATUS_PILL[review.status]

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto pb-28">
      <Link href="/administrator/programs/edit-requests" className="text-[13px] font-bold text-[#6655DF] hover:text-[#2C2368]">← Edit requests</Link>

      <div className="mt-3 mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Pill tone="brand">{KIND_TEXT[review.kind]}</Pill>
            <Pill tone={pill.tone}>{pill.label}</Pill>
          </div>
          <h1 className="text-[clamp(24px,3vw,34px)] leading-[1.15] tracking-[-0.03em] font-extrabold text-[#171C35]">{review.course.title}</h1>
          <p className="text-[#69708A] text-[14px] mt-1">
            {review.author?.name ?? "An instructor"} · submitted {fmt(review.submittedAt)}
            {typeof review.check.activeLearners === "number" && ` · ${review.check.activeLearners} active learner${review.check.activeLearners === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminButton as="link" variant="secondary" href={`/administrator/programs/${review.course.slug}`}>Open programme</AdminButton>
          <a href={`/programs/${review.course.slug}`} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center px-4 py-2 rounded-[10px] text-[14px] font-bold bg-white border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF]">
            Live page ↗
          </a>
        </div>
      </div>

      <div className="space-y-4">
        {review.note && (
          <div className="rounded-[12px] border border-[#D9D3FF] bg-[#F7F5FF] px-4 py-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#6655DF]">Instructor&apos;s note</p>
            <p className="text-[14px] text-[#171C35] mt-1 whitespace-pre-line">{review.note}</p>
          </div>
        )}
        {review.decisionNote && (
          <div className="rounded-[12px] border border-[#DFE2ED] bg-white px-4 py-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#69708A]">
              {review.reviewer?.name ? `${review.reviewer.name}'s note` : "Reviewer's note"}{review.decidedAt ? ` · ${fmt(review.decidedAt)}` : ""}
            </p>
            <p className="text-[14px] text-[#171C35] mt-1 whitespace-pre-line">{review.decisionNote}</p>
          </div>
        )}
        {open && review.liveChangedSince && (
          <div className="rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900" role="status">
            <span className="font-bold">The live programme changed after this request was started.</span>{" "}
            The comparison below is against the live version now, so it may show changes the instructor didn&apos;t make. Approving replaces the live version with the proposed one.
          </div>
        )}
        {open && review.check.minorOnly && !review.check.ok && (
          <div className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] text-red-800" role="alert">
            <p className="font-bold">This goes beyond wording, so it can&apos;t be approved while learners are active:</p>
            <ul className="list-disc pl-5 mt-1 space-y-0.5">{review.check.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
          </div>
        )}

        <Panel title="Programme details" note={fields.length ? `${fields.length} field${fields.length === 1 ? "" : "s"} changed` : "No changes"}>
          {fields.length === 0 ? (
            <p className="text-[13px] text-[#69708A]">None of the programme&apos;s details changed.</p>
          ) : (
            <div className="space-y-4">
              {fields.map(f => (
                <div key={f.field}>
                  <p className="text-[12px] font-bold text-[#171C35] mb-1.5">{f.label}</p>
                  <SideBySide before={f.before} after={f.after} />
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Curriculum"
          note={curriculumChanged ? "Added, removed, moved and changed items are marked" : "No changes"}
          action={curriculumChanged ? (
            <label className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#69708A] cursor-pointer shrink-0">
              <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="accent-[#6655DF]" />
              Show unchanged
            </label>
          ) : undefined}
        >
          <CurriculumDiff tree={tree} showAll={showAll} />
        </Panel>
      </div>

      {review.status === "SUBMITTED" && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-[#DFE2ED] bg-white/95 backdrop-blur px-4 py-3">
          <div className="max-w-350 mx-auto flex flex-wrap items-center justify-end gap-2">
            <AdminButton variant="secondary" type="button" onClick={() => setDecision("reject")}>Reject</AdminButton>
            <AdminButton variant="secondary" type="button" onClick={() => setDecision("changes")}>Request changes</AdminButton>
            <AdminButton type="button" onClick={() => setDecision("approve")} disabled={review.check.minorOnly && !review.check.ok}>
              Approve and publish
            </AdminButton>
          </div>
        </div>
      )}

      {decision && (
        <DecisionDialog
          decision={decision}
          review={review}
          onClose={() => setDecision(null)}
          onDone={() => { setDecision(null); router.refresh(); void load().then(apply) }}
        />
      )}
    </div>
  )
}
