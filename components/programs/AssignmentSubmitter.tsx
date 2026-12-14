"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { FileText, Upload, X, Check, RotateCcw, Clock, ListChecks, AlertCircle, CheckCircle2 } from "lucide-react"
import { useUploadThing } from "@/lib/uploadthing-client"
import {
  ASSIGNMENT_ACCEPT, ASSIGNMENT_MAX_MB, checkAssignmentFile, fmtFileSize,
} from "@/lib/assignment-files"
import { cn } from "@/lib/utils"
import { RubricGrid, RubricSidePanel } from "@/components/rubrics/RubricGrid"
import type { RubricMarks, RubricVersionView } from "@/lib/rubric"
import { scanRejection } from "@/lib/file-scan"

type SubmissionFile = { url: string; name: string; size?: number }
type Status = "SUBMITTED" | "RETURNED" | "ACCEPTED"

type Submission = {
  id: string
  text: string | null
  linkUrl: string | null
  files: SubmissionFile[] | null
  status: Status
  feedback: string | null
  points: number | null
  gradeBand: string | null
  /** Released rubric marks — the server never sends a marker's draft. */
  marks: RubricMarks | null
  submittedAt: string
  gradedAt: string | null
}

const metaCls = "text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]"

const STATUS: Record<Status, { label: string; cls: string; icon: React.ReactNode }> = {
  SUBMITTED: { label: "Awaiting review", cls: "bg-sky-50 text-sky-700",         icon: <Clock className="w-3 h-3" /> },
  RETURNED:  { label: "Changes needed",  cls: "bg-amber-50 text-amber-700",     icon: <RotateCcw className="w-3 h-3" /> },
  ACCEPTED:  { label: "Accepted",        cls: "bg-emerald-50 text-emerald-700", icon: <Check className="w-3 h-3" /> },
}

/** What the server sends back after a submission, for the player to update
 *  its progress (the lesson is completed by the submission itself). */
export type AssignmentSubmitResult = {
  completedIds?: string[]
  certificate?:  { id: string; verifyCode: string } | null
  enrollment?:   { status: string; completedAt: string | null } | null
}

/** A file that has been uploaded but not yet submitted, per assignment. Kept
 *  outside the component so moving to another lesson and back doesn't lose
 *  it; a reload is covered by the "leave this page?" prompt below. */
const pendingUploads = new Map<string, SubmissionFile>()

function fmtWhen(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/**
 * Submission form for an in-lesson assignment.
 *
 * Which control appears is decided by the block's own `submissionType`, and
 * the server re-checks it — the field a student fills in is not something the
 * client gets to choose. A block set to "none" is instructions only and
 * renders no form at all.
 */
export default function AssignmentSubmitter({
  slug, blockId, submissionType, points, preview, onSubmitted,
}: {
  slug: string
  blockId: string
  submissionType: "text" | "file" | "link" | "none"
  points?: string
  /** Staff preview: loads the rubric from the preview API and never submits. */
  preview?: boolean
  /** Called after a successful submission with the learner's new progress. */
  onSubmitted?: (result: AssignmentSubmitResult) => void
}) {
  const endpoint = preview
    ? `/api/preview/programs/${slug}/assignments/${blockId}`
    : `/api/student/programs/${slug}/assignments/${blockId}`
  const [submission, setSubmission] = useState<Submission | null>(null)
  const [rubric, setRubric]         = useState<RubricVersionView | null>(null)
  const [rubricOpen, setRubricOpen] = useState(false)
  const [loading, setLoading]       = useState(true)
  const [editing, setEditing]       = useState(false)
  const [busy, setBusy]             = useState(false)

  const [text, setText]   = useState("")
  const [link, setLink]   = useState("")
  const [files, setFiles] = useState<SubmissionFile[]>([])
  /** A newly uploaded file that hasn't been submitted yet. */
  const [pending, setPendingState] = useState<SubmissionFile | null>(() => pendingUploads.get(blockId) ?? null)
  const [uploading, setUploading]  = useState<{ name: string; size: number } | null>(null)
  const [progress, setProgress]    = useState(0)
  const [fileError, setFileError]  = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const setPending = useCallback((f: SubmissionFile | null) => {
    if (f) pendingUploads.set(blockId, f)
    else pendingUploads.delete(blockId)
    setPendingState(f)
  }, [blockId])

  const { startUpload, isUploading } = useUploadThing("assignmentUploader", {
    uploadProgressGranularity: "fine",
    onUploadProgress: p => setProgress(p),
  })

  // Warn before leaving while a file is attached but not submitted: on reload
  // or closing the tab, and on any link inside the site.
  useEffect(() => {
    if (!pending && !uploading) return
    const message = "You have attached a file but not submitted it. Leave this page anyway?"
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ""
    }
    function onClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.target === "_blank" || e.defaultPrevented) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
      if (!window.confirm(message)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    document.addEventListener("click", onClick, true)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      document.removeEventListener("click", onClick, true)
    }
  }, [pending, uploading])

  const load = useCallback(async () => {
    try {
      const res = await fetch(endpoint)
      const d   = await res.json()
      if (res.ok) setRubric(d.rubric ?? null)
      if (res.ok && d.submission) {
        setSubmission(d.submission)
        setText(d.submission.text ?? "")
        setLink(d.submission.linkUrl ?? "")
        setFiles(d.submission.files ?? [])
      }
      // A file uploaded earlier in this visit but not yet submitted wins over
      // the stored one, and reopens the form.
      const draft = pendingUploads.get(blockId)
      if (draft) {
        setFiles([draft])
        setEditing(true)
      }
    } finally {
      setLoading(false)
    }
  }, [endpoint, blockId])

  useEffect(() => { if (submissionType !== "none") load() }, [load, submissionType])

  if (submissionType === "none") return null

  /** Uploads the chosen file straight away so Submit is instant, but it only
   *  counts once the learner presses Submit. A new file replaces the old one. */
  async function pick(list: FileList | null) {
    const file = list?.[0]
    if (inputRef.current) inputRef.current.value = ""
    if (!file) return
    if (preview) return toast.info("Uploads are turned off in preview.")

    const problem = checkAssignmentFile(file)
    if (problem) {
      setFileError(problem)
      return
    }
    setFileError(null)
    setProgress(0)
    setUploading({ name: file.name, size: file.size })
    try {
      const uploaded = await startUpload([file])
      const u = uploaded?.[0]
      if (!u) {
        setFileError("The upload didn't finish. Check your connection and try again.")
        return
      }
      const blocked = scanRejection(u.serverData)
      if (blocked) {
        setFileError(blocked)
        return
      }
      const f = { url: u.ufsUrl, name: u.name, size: u.size }
      setFiles([f])
      setPending(f)
    } catch {
      setFileError("The upload didn't finish. Check your connection and try again.")
    } finally {
      setUploading(null)
    }
  }

  function removeFile() {
    setFiles([])
    setPending(null)
    setFileError(null)
  }

  async function submit() {
    if (preview) return toast.info("Preview only — nothing was submitted.")
    setBusy(true)
    const res = await fetch(`/api/student/programs/${slug}/assignments/${blockId}`, {
      method:  "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text:    submissionType === "text" ? text : undefined,
        linkUrl: submissionType === "link" ? link : undefined,
        files:   submissionType === "file" ? files : undefined,
      }),
    })
    const d = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) {
      const msg = d.error ?? "Could not submit. Please try again."
      if (submissionType === "file") setFileError(msg)
      return toast.error(msg)
    }
    setPending(null)
    setFileError(null)
    setSubmission(d.submission)
    setEditing(false)
    // A resubmission clears released marks; refresh which rubric applies.
    load()
    onSubmitted?.(d)
    toast.success(submission
      ? "Resubmitted for review."
      : "Submitted for review. This lesson is now complete, so you can move on.")
  }

  if (loading) {
    return <div className="mt-3 h-10 rounded-[10px] bg-[#F5F6FB] animate-pulse" />
  }

  const locked   = submission?.status === "ACCEPTED"
  const showForm = editing || !submission
  const marked   = submission?.marks && rubric ? submission.marks : null
  const maxPoints = rubric?.totalPoints ?? points

  return (
    <div className="mt-4 pt-4 border-t border-[#F0EFFA]">
      {submission && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-[0.08em]",
            STATUS[submission.status].cls,
          )}>
            {STATUS[submission.status].icon}
            {STATUS[submission.status].label}
          </span>
          <span className={metaCls}>Submitted {fmtWhen(submission.submittedAt)}</span>
          {submission.points != null && maxPoints && (
            <span className="text-[12px] font-bold text-[#171C35]">{submission.points} / {maxPoints} marks</span>
          )}
          {submission.gradeBand && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-[0.08em] bg-[#EEECFF] text-[#6655DF]">
              {submission.gradeBand}
            </span>
          )}
        </div>
      )}

      {/* Released rubric marks: the chosen level in each row, scores, comments,
          total and band. */}
      {marked && rubric && (
        <div className="mb-3">
          <p className={cn(metaCls, "mb-2")}>Your marks</p>
          <RubricGrid rubric={rubric} marks={marked} />
        </div>
      )}

      {/* Before marking, show how the work will be assessed. */}
      {!marked && rubric && (
        <button
          type="button" onClick={() => setRubricOpen(true)}
          className="mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border border-[#DFE2ED] text-[13px] font-bold text-[#6655DF] hover:border-[#6655DF] cursor-pointer"
        >
          <ListChecks className="w-3.5 h-3.5" /> How this is marked
        </button>
      )}
      {rubric && (
        <RubricSidePanel
          open={rubricOpen} onOpenChange={setRubricOpen}
          title={rubric.title}
          subtitle={`${rubric.totalPoints} points · pass mark ${rubric.passMark}`}
        >
          <RubricGrid rubric={rubric} />
        </RubricSidePanel>
      )}

      {/* Written feedback, unless it only repeats the rubric's overall comment. */}
      {submission?.feedback && submission.feedback.trim() !== (marked?.overallComment ?? "").trim() && (
        <div className="mb-3 rounded-[10px] bg-[#FAFAFF] border border-[#F0EFFA] px-3 py-2.5">
          <p className={cn(metaCls, "mb-1")}>Reviewer feedback</p>
          <p className="text-[13.5px] text-[#171C35] whitespace-pre-line">{submission.feedback}</p>
        </div>
      )}

      {!showForm ? (
        <div className="space-y-2.5">
          {submission?.text && (
            <p className="text-[13.5px] text-[#171C35] whitespace-pre-line rounded-[10px] bg-[#FAFAFF] border border-[#F0EFFA] px-3 py-2.5">
              {submission.text}
            </p>
          )}
          {submission?.linkUrl && (
            <a href={submission.linkUrl} target="_blank" rel="noopener noreferrer"
               className="inline-block text-[13.5px] font-bold text-[#6655DF] underline underline-offset-2 break-all">
              {submission.linkUrl}
            </a>
          )}
          {(submission?.files ?? []).length > 0 && (
            <ul className="space-y-1.5">
              {(submission?.files ?? []).map((f, i) => (
                <li key={i}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer"
                     className="inline-flex items-center gap-2 px-3 py-2 rounded-[10px] border border-[#DFE2ED] bg-[#FAFAFF] text-[13.5px] font-bold text-[#171C35] hover:border-[#6655DF] no-underline">
                    <FileText className="w-3.5 h-3.5 text-[#6655DF]" />
                    {f.name}
                  </a>
                </li>
              ))}
            </ul>
          )}

          {!locked && (
            <button
              type="button" onClick={() => setEditing(true)}
              className="mt-1 px-4 py-2 rounded-[10px] text-[14px] font-bold border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] cursor-pointer transition-colors"
            >
              {submission?.status === "RETURNED" ? "Revise and resubmit" : "Edit submission"}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {submissionType === "text" && (
            <textarea
              value={text} onChange={e => setText(e.target.value)} rows={5}
              placeholder="Write your response…"
              className="w-full px-3 py-2 text-[14px] bg-white border border-[#DFE2ED] rounded-[10px] text-[#171C35] outline-none focus:border-[#6655DF] resize-y"
            />
          )}

          {submissionType === "link" && (
            <input
              value={link} onChange={e => setLink(e.target.value)}
              placeholder="https://…"
              className="w-full px-3 py-2 text-[14px] bg-white border border-[#DFE2ED] rounded-[10px] text-[#171C35] outline-none focus:border-[#6655DF]"
            />
          )}

          {submissionType === "file" && (
            <div className="space-y-2">
              {uploading ? (
                <div className="px-3.5 py-3 rounded-[12px] border border-[#DFE2ED] bg-[#FAFAFF]" aria-live="polite">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-[#6655DF] shrink-0" />
                    <span className="flex-1 min-w-0 text-[13.5px] font-bold text-[#171C35] truncate">{uploading.name}</span>
                    <span className="text-[12px] text-[#8A90A6] shrink-0">{fmtFileSize(uploading.size)}</span>
                  </div>
                  <div className="mt-2.5 h-1.5 rounded-full bg-[#E7E5FB] overflow-hidden">
                    <div className="h-full bg-[#6655DF] transition-[width] duration-200" style={{ width: `${Math.max(3, progress)}%` }} />
                  </div>
                  <p className="mt-1.5 text-[12px] font-semibold text-[#69708A]">Uploading… {Math.round(progress)}%</p>
                </div>
              ) : files.length > 0 ? (
                <div className={cn(
                  "px-3.5 py-3 rounded-[12px] border",
                  pending ? "border-emerald-200 bg-emerald-50/60" : "border-[#DFE2ED] bg-[#FAFAFF]",
                )}>
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-[#6655DF] shrink-0" />
                      <span className="flex-1 min-w-0 text-[13.5px] font-bold text-[#171C35] truncate">{f.name}</span>
                      {f.size ? <span className="text-[12px] text-[#8A90A6] shrink-0">{fmtFileSize(f.size)}</span> : null}
                      <button
                        type="button" onClick={removeFile}
                        aria-label={`Remove ${f.name}`}
                        className="w-6 h-6 flex items-center justify-center rounded-full text-[#8A90A6] hover:bg-red-50 hover:text-red-500 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {pending ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ready to submit. Press {submission ? "Resubmit" : "Submit"} to hand it in.
                    </p>
                  ) : (
                    <p className="mt-2 text-[12px] text-[#8A90A6]">Your current submission. Choose a new file to replace it.</p>
                  )}
                  <button
                    type="button" onClick={() => inputRef.current?.click()}
                    className="mt-2 text-[12.5px] font-bold text-[#6655DF] hover:text-[#2C2368] cursor-pointer"
                  >
                    Replace file
                  </button>
                </div>
              ) : (
                <button
                  type="button" onClick={() => inputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center gap-1.5 py-6 rounded-[12px] border border-dashed border-[#C9CCDD] hover:border-[#6655DF] cursor-pointer transition-colors"
                >
                  <Upload className="w-5 h-5 text-[#6655DF]" />
                  <span className="text-[14px] font-bold text-[#6655DF]">Choose a file</span>
                  <span className="text-[12px] text-[#8A90A6]">PDF or Word (.pdf, .doc, .docx), up to {ASSIGNMENT_MAX_MB} MB</span>
                </button>
              )}
              <input
                ref={inputRef} type="file" accept={ASSIGNMENT_ACCEPT} className="hidden"
                disabled={isUploading} onChange={e => pick(e.target.files)}
              />
              {fileError && (
                <p role="alert" className="flex items-start gap-1.5 text-[12.5px] font-bold text-red-600">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  {fileError}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button" onClick={submit}
              disabled={busy || isUploading || (submissionType === "file" && files.length === 0)}
              className="px-5 py-2 rounded-[10px] text-[14px] font-bold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {busy ? "Submitting…" : submission ? "Resubmit" : "Submit"}
            </button>
            {preview && (
              <span className="text-[12px] font-bold text-[#8A90A6]">Preview: submitting is turned off.</span>
            )}
            {submission && (
              <button
                type="button"
                onClick={() => {
                  setPending(null)
                  setFileError(null)
                  setFiles(submission?.files ?? [])
                  setEditing(false)
                }}
                className="px-4 py-2 rounded-[10px] text-[14px] font-bold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
