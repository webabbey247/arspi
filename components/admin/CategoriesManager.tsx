"use client"

import { useState } from "react"
import { toast } from "sonner"
import { RowActions, RowIcon, inputCls } from "@/components/admin/AdminKit"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { SkeletonCardList, TableSkeletonRows } from "@/components/ui/skeleton"
import { fmtDate } from "@/lib/format"

const PAGE_SIZE = 20

export type ManagedCategory = {
  id:            string
  name:          string
  slug:          string
  createdAt:     string
  /** How many items sit in it; the API refuses to delete one in use. */
  count:         number
  displayOrder?: number
}

type CategoryValues = { name: string; displayOrder?: number }
type Noun = { one: string; many: string }

function CategoryModal({ category, noun, placeholder, defaultOrder, onSave, onClose }: {
  category:     ManagedCategory | null
  noun:         Noun
  placeholder:  string
  /** Set when categories have an order; shows the Display order field. */
  defaultOrder: number | null
  onSave:       (values: CategoryValues) => Promise<void>
  onClose:      () => void
}) {
  const [name, setName]     = useState(category?.name ?? "")
  const [order, setOrder]   = useState(String(category?.displayOrder ?? defaultOrder ?? 0))
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError("")
    setSaving(true)
    try { await onSave({ name: name.trim(), ...(defaultOrder !== null && { displayOrder: parseInt(order, 10) || 0 }) }) }
    catch (err) { setError(err instanceof Error ? err.message : "Something went wrong.") }
    finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171C35]/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] p-5 flex items-start justify-between gap-4">
          <div>
            <div className="font-heading text-[1.125rem] tracking-[-0.005em] leading-[1.3] font-medium text-slate-300">
              {category ? "Edit Category" : "New Category"}
            </div>
            <div className="font-body text-[0.75rem] tracking-[0em] leading-normal font-normal text-slate-300 mt-0.5">
              {category ? defaultOrder !== null ? "Update the category." : "Update the category name." : `Create a new ${noun.one} category.`}
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-white/35 hover:text-white text-xl leading-none shrink-0 bg-[#EEECFF]/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
          <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={placeholder} className={inputCls} required />
          {defaultOrder !== null && (
            <label className="flex flex-col gap-1 text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px]">
              Display order
              <input type="number" step="1" value={order} onChange={e => setOrder(e.target.value)} className={`${inputCls} font-normal tracking-normal`} />
            </label>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving || !name.trim()} className="px-5 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer">
              {saving ? "Saving…" : category ? "Save" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Categories tab for an admin section: search, list, create, rename and
 *  delete against `endpoint` (GET is the page's job, since it also needs the
 *  list for its own forms and filters). */
export default function CategoriesManager({
  categories, loading, endpoint, noun, placeholder, ordered = false, creating, onCreateClose, onChanged,
}: {
  categories:    ManagedCategory[]
  loading:       boolean
  /** POST here to create; PUT / DELETE `${endpoint}/${id}`. */
  endpoint:      string
  /** What the categories hold, e.g. { one: "program", many: "programs" }. */
  noun:          Noun
  placeholder:   string
  /** The categories have an admin-set display order. */
  ordered?:      boolean
  /** The page header's "New Category" button opens the create modal. */
  creating:      boolean
  onCreateClose: () => void
  onChanged:     () => Promise<void>
}) {
  const [search, setSearch]     = useState("")
  const [page, setPage]         = useState(1)
  const [editing, setEditing]   = useState<ManagedCategory | null>(null)
  const [deleting, setDeleting] = useState<ManagedCategory | null>(null)

  const filtered   = categories.filter(c => !search || c.name.toLowerCase().includes(search.toLowerCase()))
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const columns    = ["Name", "Slug", noun.many, ...(ordered ? ["Order"] : []), "Created", ""]
  const nextOrder  = Math.max(-1, ...categories.map(c => c.displayOrder ?? 0)) + 1

  function closeModal() {
    setEditing(null)
    onCreateClose()
  }

  async function handleSave(values: CategoryValues) {
    const res  = await fetch(editing ? `${endpoint}/${editing.id}` : endpoint, {
      method:  editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(values),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? "Failed to save category.")
    closeModal()
    await onChanged()
  }

  async function handleDelete() {
    if (!deleting) return
    const res = await fetch(`${endpoint}/${deleting.id}`, { method: "DELETE" })
    if (!res.ok) {
      const d = await res.json()
      toast.error(d.error ?? "Failed to delete.")
      return
    }
    setDeleting(null)
    await onChanged()
  }

  return (
    <>
      <div className="rounded-[16px] border border-[#DFE2ED] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 sm:px-4 py-3 bg-white border-b border-[#DFE2ED]">
          <div className="relative w-full sm:w-64">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A90A6]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Search categories…" className="w-full pl-8 pr-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded-[10px] text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors" />
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
                {columns.map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows colSpan={columns.length} />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-[#8A90A6]">No categories yet.</td></tr>
              ) : paginated.map(cat => (
                <tr key={cat.id} className="border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF] transition-colors">
                  <td className="px-4 py-3 font-semibold text-[#171C35] whitespace-nowrap">{cat.name}</td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{cat.slug}</td>
                  <td className="px-4 py-3 whitespace-nowrap"><span className="px-2 py-0.5 rounded-full bg-[#F5F6FB] text-[#69708A] text-[11px] font-semibold">{cat.count}</span></td>
                  {ordered && <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{cat.displayOrder}</td>}
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{fmtDate(cat.createdAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <button onClick={() => setEditing(cat)} aria-label={`Edit ${cat.name}`} className="w-7 h-7 flex items-center justify-center rounded-[8px] border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] hover:bg-amber-50 cursor-pointer transition-colors">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button onClick={() => setDeleting(cat)} aria-label={`Delete ${cat.name}`} className="w-7 h-7 flex items-center justify-center rounded-[8px] border border-red-200 bg-red-50 text-red-500 hover:border-red-400 hover:text-red-600 hover:bg-red-100 cursor-pointer transition-colors">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards — mobile */}
        <div className="md:hidden flex flex-col">
          {loading ? (
            <SkeletonCardList />
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-[#8A90A6] text-[13px]">No categories yet.</div>
          ) : paginated.map(cat => (
            <div key={cat.id} className="px-4 py-4 border-b border-[#F0EFFA] last:border-none flex flex-col gap-3">
              <p className="font-semibold text-[#171C35] text-[14px] leading-tight">{cat.name}</p>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-[#F5F6FB] text-[#69708A] text-[11px] font-semibold">
                  {cat.count} {cat.count === 1 ? noun.one : noun.many}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Slug</dt>
                  <dd className="text-[#171C35] font-medium truncate">{cat.slug}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Created</dt>
                  <dd className="text-[#171C35] font-medium">{fmtDate(cat.createdAt)}</dd>
                </div>
              </dl>

              <RowActions
                label={`Actions for ${cat.name}`}
                items={[
                  { label: "Edit category",   icon: RowIcon.edit,  onSelect: () => setEditing(cat) },
                  { type: "separator" },
                  { label: "Delete category", icon: RowIcon.trash, danger: true, onSelect: () => setDeleting(cat) },
                ]}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#FAFAFF] border-t border-[#DFE2ED]">
          <p className="text-[11px] text-[#8A90A6]">
            {filtered.length === 0 ? (
              <>Showing <span className="font-semibold text-[#69708A]">0</span> of <span className="font-semibold text-[#69708A]">{categories.length}</span> categories</>
            ) : (
              <>Showing <span className="font-semibold text-[#69708A]">{(page - 1) * PAGE_SIZE + 1}</span>–<span className="font-semibold text-[#69708A]">{Math.min(page * PAGE_SIZE, filtered.length)}</span> of <span className="font-semibold text-[#69708A]">{filtered.length}</span> {filtered.length === 1 ? "category" : "categories"}</>
            )}
          </p>
          {filtered.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded-[8px] text-[12px] font-semibold border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">Prev</button>
              <span className="text-[11px] font-semibold text-[#69708A] px-2">{page} / {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1 rounded-[8px] text-[12px] font-semibold border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">Next</button>
            </div>
          )}
        </div>
      </div>

      {(creating || editing) && (
        <CategoryModal
          category={editing} noun={noun} placeholder={placeholder}
          defaultOrder={ordered ? nextOrder : null}
          onSave={handleSave} onClose={closeModal}
        />
      )}
      {deleting && (
        <ConfirmDialog
          message={`Delete category "${deleting.name}"? This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
