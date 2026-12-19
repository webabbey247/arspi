"use client"

import { useState, useEffect, useCallback } from "react"
import Image from "next/image"
import { TableSkeletonRows, SkeletonCardList } from "@/components/ui/skeleton"
import { AdminPageHeader, RowActions, RowIcon, StatTile } from "@/components/admin/AdminKit"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { fmtDate } from "@/lib/format"
import { toast } from "sonner"
import CategoriesManager from "@/components/admin/CategoriesManager"
import MemberDrawer, { type MemberFormValues } from "./_components/MemberDrawer"
import type { TeamCategory, TeamMember } from "./_components/types"

type Tab = "members" | "categories"

const TONES = ["amber", "emerald", "sky", "slate"] as const

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AdminTeamPage() {
  const [tab, setTab]           = useState<Tab>("members")
  const [members, setMembers]   = useState<TeamMember[]>([])
  const [total, setTotal]       = useState(0)
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")
  const [drawer, setDrawer]     = useState<"create" | TeamMember | null>(null)
  const [toDelete, setToDelete] = useState<TeamMember | null>(null)
  const PAGE_SIZE               = 20
  const [page, setPage]         = useState(1)

  const [categories, setCategories]               = useState<TeamCategory[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoryCreating, setCategoryCreating]   = useState(false)

  const fetchCategories = useCallback(async () => {
    setCategoriesLoading(true)
    try {
      const res  = await fetch("/api/admin/team/categories")
      const data = await res.json()
      if (res.ok) setCategories(data.categories ?? [])
    } finally {
      setCategoriesLoading(false)
    }
  }, [])

  const fetchMembers = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch(`/api/admin/team?page=${page}&limit=${PAGE_SIZE}`)
      const data = await res.json()
      if (res.ok) {
        setMembers(data.members ?? [])
        setTotal(data.pagination?.total ?? 0)
      }
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { fetchMembers() }, [fetchMembers])
  useEffect(() => { fetchCategories() }, [fetchCategories])

  /** A category write can change names and order in the member list, and a
   *  member write changes the category counts. */
  const refresh = async () => { await Promise.all([fetchMembers(), fetchCategories()]) }

  // Reset to page 1 when search changes (search is applied client-side)
  useEffect(() => { setPage(1) }, [search])

  async function handleSave(values: MemberFormValues) {
    const editing = drawer !== "create" ? drawer : null
    const payload = {
      name:         values.name,
      position:     values.position,
      categoryId:   values.categoryId,
      coverImage:   values.coverImage  || null,
      description:  values.description || null,
      displayOrder: parseInt(values.displayOrder, 10) || 0,
    }
    const res  = await fetch(editing ? `/api/admin/team/${editing.id}` : "/api/admin/team", {
      method:  editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? "Failed to save.")
    setDrawer(null)
    await refresh()
  }

  async function handleDelete() {
    if (!toDelete) return
    const res = await fetch(`/api/admin/team/${toDelete.id}`, { method: "DELETE" })
    if (!res.ok && res.status !== 204) {
      const data = await res.json()
      toast.error(data.error ?? "Failed to delete.")
    }
    setToDelete(null)
    await refresh()
  }

  // Client-side search across the current page
  const filtered = members.filter(m =>
    !search
      || m.name.toLowerCase().includes(search.toLowerCase())
      || m.position.toLowerCase().includes(search.toLowerCase())
  )

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const startIdx   = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endIdx     = Math.min(page * PAGE_SIZE, total)

  // The first category gets the large cards on the public page.
  const leadership = categories[0]
  const withPhoto  = members.filter(m => !!m.coverImage).length
  const byCategory = categories
    .map((c, i) => ({ label: c.name.toLowerCase(), value: c._count.members, tone: TONES[i % TONES.length] }))
    .filter(b => b.value > 0)
  const badgeTone = (m: TeamMember) =>
    m.categoryId === leadership?.id ? "bg-[#FEF3C7] text-[#B45309]" : "bg-[#EEECFF] text-[#6655DF]"

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
      <AdminPageHeader
        title="Team"
        description="Team profiles and the categories they sit in, as shown on the public team page."
        actions={
          <button
            onClick={() => tab === "members" ? setDrawer("create") : setCategoryCreating(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[14px] font-bold bg-[#6655DF] text-white hover:bg-[#2C2368] transition-colors cursor-pointer"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            {tab === "members" ? "New Member" : "New Category"}
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 mt-6">
        <StatTile
          label="Members" value={total} loading={loading}
          motif="dots" accent="text-[#6655DF]" tone="bg-[#EEECFF] text-[#6655DF]"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>}
          breakdown={byCategory}
        />
        <StatTile
          label="Leadership" value={leadership?._count.members ?? 0} loading={categoriesLoading}
          motif="rings" accent="text-amber-600" tone="bg-amber-50 text-amber-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>}
          hint={leadership?.name ?? "No categories yet"}
        />
        <StatTile
          label="With a photo" value={withPhoto} loading={loading}
          motif="hatch" accent="text-emerald-600" tone="bg-emerald-50 text-emerald-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>}
          hint={`${members.length - withPhoto} still missing one`}
        />
        <StatTile
          label="Categories" value={categories.length} loading={categoriesLoading}
          motif="grid" accent="text-sky-600" tone="bg-sky-50 text-sky-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>}
          hint="Groups on the public page"
        />
      </div>

      <div className="flex gap-1 mb-5 bg-[#F5F6FB] rounded-[12px] p-1 w-fit">
        {(["members", "categories"] as Tab[]).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`shrink-0 whitespace-nowrap px-4 py-1.5 rounded-[9px] text-[13px] font-semibold capitalize transition-colors cursor-pointer ${tab === t ? "bg-white text-[#171C35] shadow-sm" : "text-[#69708A] hover:text-[#171C35]"}`}>
            {t}
            <span className="ml-1 font-normal text-[#8A90A6]">({t === "members" ? total : categories.length})</span>
          </button>
        ))}
      </div>

      {tab === "categories" && (
        <CategoriesManager
          categories={categories.map(c => ({ ...c, count: c._count.members }))}
          loading={categoriesLoading}
          endpoint="/api/admin/team/categories"
          noun={{ one: "member", many: "members" }}
          placeholder="e.g. Advisory Board"
          ordered
          creating={categoryCreating}
          onCreateClose={() => setCategoryCreating(false)}
          onChanged={refresh}
        />
      )}

      {/* Table card */}
      {tab === "members" && (
      <div className="rounded-[16px] border border-[#DFE2ED] overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 sm:px-4 py-3 bg-white border-b border-[#DFE2ED]">
          <div className="relative w-full sm:w-64">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A90A6]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search members…"
              className="w-full pl-8 pr-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors"
            />
          </div>
        </div>

        {/* Table — desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
                {["Member", "Position", "Category", "Order", "Updated", ""].map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows colSpan={6} />
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[#8A90A6]">No team members found.</td></tr>
              ) : filtered.map(m => (
                <tr key={m.id} className="border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF] transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {m.coverImage ? (
                        <Image src={m.coverImage} alt={m.name} width={36} height={48} className="w-9 h-12 rounded-md object-cover border border-[#DFE2ED] shrink-0" />
                      ) : (
                        <div className="w-9 h-12 rounded-md bg-[#6655DF] flex items-center justify-center text-white text-[11px] font-semibold shrink-0">
                          {m.name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                      )}
                      <span className="font-semibold text-[#171C35] whitespace-nowrap">{m.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#69708A]">{m.position}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeTone(m)}`}>
                      {m.category.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{m.displayOrder}</td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{fmtDate(m.updatedAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <RowActions
                      label={`Actions for ${m.name}`}
                      items={[
                        { label: "Edit member",   icon: RowIcon.edit,  onSelect: () => setDrawer(m) },
                        { type: "separator" },
                        { label: "Delete member", icon: RowIcon.trash, danger: true, onSelect: () => setToDelete(m) },
                      ]}
                    />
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
            <div className="px-4 py-10 text-center text-[#8A90A6] text-[13px]">No team members found.</div>
          ) : filtered.map(m => (
            <div key={m.id} className="px-4 py-4 border-b border-[#F0EFFA] last:border-none flex flex-col gap-3">
              <div className="flex items-start gap-3">
                {m.coverImage ? (
                  <Image src={m.coverImage} alt={m.name} width={40} height={40} className="w-10 h-10 rounded-[8px] object-cover border border-[#DFE2ED] shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-[8px] bg-[#6655DF] flex items-center justify-center text-white text-[12px] font-semibold shrink-0">
                    {m.name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#171C35] text-[14px] leading-tight">{m.name}</p>
                  <p className="text-[12px] text-[#8A90A6] mt-0.5 line-clamp-2">{m.position}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeTone(m)}`}>
                  {m.category.name}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Order</dt>
                  <dd className="text-[#171C35] font-medium">{m.displayOrder}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Updated</dt>
                  <dd className="text-[#171C35] font-medium">{fmtDate(m.updatedAt)}</dd>
                </div>
              </dl>

              <RowActions
                label={`Actions for ${m.name}`}
                items={[
                  { label: "Edit member",   icon: RowIcon.edit,  onSelect: () => setDrawer(m) },
                  { type: "separator" },
                  { label: "Delete member", icon: RowIcon.trash, danger: true, onSelect: () => setToDelete(m) },
                ]}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#FAFAFF] border-t border-[#DFE2ED]">
          <p className="text-[11px] text-[#8A90A6]">
            {total === 0 ? (
              <>Showing <span className="font-semibold text-[#69708A]">0</span> of <span className="font-semibold text-[#69708A]">0</span> members</>
            ) : (
              <>Showing <span className="font-semibold text-[#69708A]">{startIdx}</span>–<span className="font-semibold text-[#69708A]">{endIdx}</span> of <span className="font-semibold text-[#69708A]">{total}</span> {total === 1 ? "member" : "members"}</>
            )}
          </p>
          {total > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 rounded-[8px] text-[12px] font-semibold border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Prev
              </button>
              <span className="text-[11px] font-semibold text-[#69708A] px-2">{page} / {totalPages}</span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1 rounded-[8px] text-[12px] font-semibold border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Modals */}
      {drawer !== null && (
        <MemberDrawer
          member={drawer === "create" ? null : drawer}
          categories={categories}
          onSave={handleSave}
          onClose={() => setDrawer(null)}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          message={`Delete "${toDelete.name}"? This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
