/**
 * Comparison helpers for the admin's edit-request review: which fields
 * changed, a word-by-word diff of text, and the curriculum as a tree with
 * added / removed / moved / changed items marked. Client-safe.
 */
import { EDITABLE_FIELDS, sameValue, type ProgramContent } from "@/lib/program-edit"

export type DiffSeg = { type: "same" | "add" | "del"; text: string }

/** Rich text to plain words, so a diff shows wording rather than markup. */
export function htmlToText(v: unknown): string {
  if (v === null || v === undefined) return ""
  if (typeof v !== "string") return typeof v === "object" ? JSON.stringify(v) : String(v)
  return v
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
}

/** Word-level diff (longest common subsequence over words and spaces). */
export function wordDiff(before: string, after: string): DiffSeg[] {
  const a = before.split(/(\s+)/).filter(Boolean)
  const b = after.split(/(\s+)/).filter(Boolean)
  // Trim the common start and end: most edits touch a few words.
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let endA = a.length, endB = b.length
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB-- }
  const midA = a.slice(start, endA), midB = b.slice(start, endB)

  const segs: DiffSeg[] = []
  const push = (type: DiffSeg["type"], text: string) => {
    if (!text) return
    const last = segs[segs.length - 1]
    if (last && last.type === type) last.text += text
    else segs.push({ type, text })
  }
  push("same", a.slice(0, start).join(""))

  if (midA.length * midB.length > 2_000_000) {
    // Too large to align word by word: show it as a replacement.
    push("del", midA.join("")); push("add", midB.join(""))
  } else {
    const n = midA.length, m = midB.length
    const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
      }
    }
    let i = 0, j = 0
    while (i < n && j < m) {
      if (midA[i] === midB[j]) { push("same", midA[i]); i++; j++ }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push("del", midA[i]); i++ }
      else { push("add", midB[j]); j++ }
    }
    while (i < n) push("del", midA[i++])
    while (j < m) push("add", midB[j++])
  }
  push("same", a.slice(endA).join(""))
  return segs
}

export const FIELD_LABELS: Record<string, string> = {
  title: "Title", slug: "Web address (slug)", excerpt: "Excerpt", thumbnail: "Cover image",
  pricing: "Pricing", paymentType: "Payment type", price: "Price", level: "Level", featured: "Featured",
  predefinedAnalytics: "Public metrics", categoryId: "Category", tagline: "Tagline", duration: "Duration",
  format: "Format", programFormatId: "Format", startDate: "Start date", endDate: "End date",
  cohortSize: "Cohort size", rating: "Rating", reviewCount: "Review count", enrolledCount: "Enrolled count",
  countriesCount: "Countries count", overview: "Overview", outlineIntro: "Outline intro",
  welcomeNote: "Welcome note", targetAudience: "Who it's for", learningObjectives: "What you'll learn",
  whatIsIncluded: "What's included", faqs: "FAQs", facilitators: "Facilitators", curriculum: "Curriculum",
}

/** How a value reads in the comparison. Lists become one item per line. */
export function displayValue(field: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return ""
  if (field === "faqs") {
    return (Array.isArray(v) ? v : []).map((f: { q?: string; a?: string }, i) =>
      `Q${i + 1}. ${f?.q ?? ""}\n${htmlToText(f?.a ?? "")}`).join("\n\n")
  }
  if (field === "facilitators") {
    return (Array.isArray(v) ? v : []).map((f: { name?: string; title?: string; bio?: string }) =>
      `${f?.name ?? ""}, ${f?.title ?? ""}\n${htmlToText(f?.bio ?? "")}`).join("\n\n")
  }
  if (Array.isArray(v)) return v.map(x => `• ${htmlToText(x)}`).join("\n")
  if (typeof v === "boolean") return v ? "Yes" : "No"
  return htmlToText(v)
}

export type FieldChange = { field: string; label: string; before: string; after: string }

/** Every non-curriculum field whose value differs. */
export function changedFields(base: Partial<ProgramContent> | null, next: Partial<ProgramContent>): FieldChange[] {
  const b = (base ?? {}) as Record<string, unknown>, n = next as Record<string, unknown>
  return EDITABLE_FIELDS
    .filter(f => f !== "curriculum" && !sameValue(b[f], n[f]))
    .map(f => ({ field: f, label: FIELD_LABELS[f] ?? f, before: displayValue(f, b[f]), after: displayValue(f, n[f]) }))
}

// ── Curriculum tree ─────────────────────────────────────────────────────────

export type NodeStatus = "same" | "changed" | "added" | "removed" | "moved"

export type KeyChange = { key: string; before: string; after: string }

export type BlockNode = {
  id: string; type: string; label: string; status: NodeStatus; changes: KeyChange[]
}
export type LessonNode = {
  id: string; title: string; status: NodeStatus; changes: KeyChange[]; blocks: BlockNode[]
  /** Position before and after, 1-based, for "moved". */
  from?: number; to?: number
}
export type ModuleNode = {
  id: string; title: string; status: NodeStatus; changes: KeyChange[]; lessons: LessonNode[]
  from?: number; to?: number
}

type Obj = Record<string, unknown>
const objs = (v: unknown): Obj[] => (Array.isArray(v) ? v : []).filter((x): x is Obj => !!x && typeof x === "object")
const idOf = (o: Obj, i: number) => (typeof o.id === "string" && o.id) || `#${i}`

const KEY_NAMES: Record<string, string> = {
  title: "Title", desc: "Description", description: "Description", orientation: "Orientation",
  content: "Text", caption: "Caption", question: "Question", options: "Options", correctIndex: "Correct answer",
  explanation: "Explanation", variants: "Alternative questions", questions: "Questions",
  instructions: "Instructions", submissionType: "Submission type", dueInDays: "Due (days)", points: "Points",
  rubricId: "Rubric", isFinalProject: "Final project", url: "Link or file", code: "Diagram",
  estimatedMinutes: "Estimated minutes", focus: "Focus", brief: "Brief", mustCover: "Must cover",
  mustNotCover: "Must not cover", fileName: "File name", fileSize: "File size",
}

function show(key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return ""
  if (key === "options" && Array.isArray(v)) return v.map((o, i) => `${String.fromCharCode(65 + i)}. ${htmlToText(o)}`).join("\n")
  if (key === "correctIndex" && typeof v === "number") return String.fromCharCode(65 + v)
  if (key === "variants" && Array.isArray(v)) {
    return v.map((x: Obj, i) => `${i + 1}. ${htmlToText(x?.question)}\n${(Array.isArray(x?.options) ? x.options : [])
      .map((o: unknown, k: number) => `   ${String.fromCharCode(65 + k)}. ${htmlToText(o)}${x?.correctIndex === k ? " ✓" : ""}`).join("\n")}`).join("\n")
  }
  if (Array.isArray(v)) return v.map(x => `• ${htmlToText(x)}`).join("\n")
  if (typeof v === "boolean") return v ? "Yes" : "No"
  return htmlToText(v)
}

function keyChanges(a: Obj, b: Obj, skip: string[]): KeyChange[] {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !skip.includes(k))
  return keys.filter(k => !sameValue(a[k], b[k]))
    .map(k => ({ key: KEY_NAMES[k] ?? k, before: show(k, a[k]), after: show(k, b[k]) }))
}

const BLOCK_NAMES: Record<string, string> = {
  text: "Text", video: "Video", image: "Image", diagram: "Diagram", document: "Document", pdf: "PDF",
  quiz: "Quiz", questionnaire: "Think about", survey: "Survey", assignment: "Assignment",
}
function blockLabel(b: Obj): string {
  const type = String(b.type ?? "")
  const name = type === "assignment" && b.isFinalProject ? "Final project" : BLOCK_NAMES[type] ?? "Block"
  const hint = htmlToText(b.title || b.question || b.caption || b.content || "").split("\n")[0].slice(0, 70)
  return hint ? `${name}: ${hint}` : name
}

/** Lines up two lists by id: kept items in the new order, then removed ones. */
function align<T>(before: Obj[], after: Obj[], make: (a: Obj | null, b: Obj | null, from?: number, to?: number) => T): T[] {
  const beforeIdx = new Map(before.map((o, i) => [idOf(o, i), i]))
  const afterIds = new Set(after.map((o, i) => idOf(o, i)))
  const out: T[] = after.map((o, i) => {
    const bi = beforeIdx.get(idOf(o, i))
    return make(bi === undefined ? null : before[bi], o, bi === undefined ? undefined : bi + 1, i + 1)
  })
  before.forEach((o, i) => { if (!afterIds.has(idOf(o, i))) out.push(make(o, null, i + 1, undefined)) })
  return out
}

/** Whether an item kept its place relative to the other kept items. */
function relativeMoves(before: Obj[], after: Obj[]): Set<string> {
  const afterIds = new Set(after.map((o, i) => idOf(o, i)))
  const beforeIds = new Set(before.map((o, i) => idOf(o, i)))
  const keptBefore = before.map((o, i) => idOf(o, i)).filter(id => afterIds.has(id))
  const keptAfter = after.map((o, i) => idOf(o, i)).filter(id => beforeIds.has(id))
  return new Set(keptAfter.filter((id, i) => keptBefore[i] !== id))
}

export function curriculumTree(base: unknown, next: unknown): ModuleNode[] {
  const ma = objs(base), mb = objs(next)
  const movedModules = relativeMoves(ma, mb)
  return align(ma, mb, (a, b, from, to): ModuleNode => {
    const o = (b ?? a)!
    const id = idOf(o, (to ?? from ?? 1) - 1)
    const la = objs(a?.lessons), lb = objs(b?.lessons)
    const movedLessons = relativeMoves(la, lb)
    const lessons = align(la, lb, (x, y, lf, lt): LessonNode => {
      const lo = (y ?? x)!
      const lid = idOf(lo, (lt ?? lf ?? 1) - 1)
      const ba = objs(x?.blocks), bb = objs(y?.blocks)
      const movedBlocks = relativeMoves(ba, bb)
      const blocks = align(ba, bb, (p, q): BlockNode => {
        const bo = (q ?? p)!
        const bid = String(bo.id ?? "")
        const changes = p && q ? keyChanges(p, q, ["id"]) : []
        const status: NodeStatus = !p ? "added" : !q ? "removed"
          : changes.length ? "changed" : movedBlocks.has(bid) ? "moved" : "same"
        return { id: bid, type: String(bo.type ?? ""), label: blockLabel(bo), status, changes }
      })
      const changes = x && y ? keyChanges(x, y, ["id", "blocks"]) : []
      const inner = blocks.some(k => k.status !== "same")
      const status: NodeStatus = !x ? "added" : !y ? "removed"
        : movedLessons.has(lid) ? "moved" : changes.length || inner ? "changed" : "same"
      return { id: lid, title: String(lo.title ?? "Untitled lesson"), status, changes, blocks, from: lf, to: lt }
    })
    const changes = a && b ? keyChanges(a, b, ["id", "lessons"]) : []
    const inner = lessons.some(l => l.status !== "same")
    const status: NodeStatus = !a ? "added" : !b ? "removed"
      : movedModules.has(id) ? "moved" : changes.length || inner ? "changed" : "same"
    return { id, title: String(o.title ?? "Untitled module"), status, changes, lessons, from, to }
  })
}
