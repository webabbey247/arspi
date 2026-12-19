"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"
import { useImageUpload } from "@/hooks/useImageUpload"
import type { TeamCategory, TeamMember } from "./types"

// TipTap is heavy and only needed once the drawer opens.
const RichTextEditor = dynamic(() => import("@/components/ui/RichTextEditor"), { ssr: false })

// ── Cover image upload ───────────────────────────────────────────────────────

function CoverUpload({
  value, onChange,
}: {
  value: string; onChange: (url: string) => void
}) {
  const { uploading, pick, input } = useImageUpload(onChange)

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        <div className="relative w-full aspect-3/4 max-w-48 rounded overflow-hidden border border-[#DFE2ED] bg-[#F5F6FB]">
          <Image src={value} alt="Cover" fill className="object-cover" />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      ) : (
        <div className="w-full aspect-3/4 max-w-48 rounded bg-[#F5F6FB] border border-dashed border-[#DFE2ED] flex items-center justify-center text-[#8A90A6]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
        </div>
      )}
      <button
        type="button"
        onClick={pick}
        disabled={uploading}
        className="px-3 py-1.5 rounded text-[12px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 transition-colors cursor-pointer w-fit"
      >
        {uploading ? "Uploading…" : value ? "Replace cover" : "Upload cover"}
      </button>
      {input}
    </div>
  )
}

// ── Form ──────────────────────────────────────────────────────────────────────

const inputCls = "w-full px-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors resize-none"

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-bold text-[#69708A] uppercase tracking-[0.4px]">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

export type MemberFormValues = {
  name:         string
  position:     string
  categoryId:   string
  coverImage:   string
  description:  string
  displayOrder: string
}

const EMPTY: MemberFormValues = {
  name:         "",
  position:     "",
  categoryId:   "",
  coverImage:   "",
  description:  "",
  displayOrder: "0",
}

export default function MemberDrawer({
  member, categories, onSave, onClose,
}: {
  member: TeamMember | null
  categories: TeamCategory[]
  onSave: (v: MemberFormValues) => Promise<void>
  onClose: () => void
}) {
  const [form, setForm] = useState<MemberFormValues>(
    member
      ? {
          name:         member.name,
          position:     member.position,
          categoryId:   member.categoryId,
          coverImage:   member.coverImage  ?? "",
          description:  member.description ?? "",
          displayOrder: String(member.displayOrder),
        }
      : EMPTY
  )
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState("")

  function set<K extends keyof MemberFormValues>(key: K, val: MemberFormValues[K]) {
    setForm(f => ({ ...f, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSaving(true)
    try { await onSave(form) }
    catch (err) { setError(err instanceof Error ? err.message : "Something went wrong.") }
    finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-100 flex items-start justify-end bg-[#171C35]/40">
      <div className="bg-white h-full w-full max-w-md shadow-2xl flex flex-col overflow-hidden">
        <div className="bg-[linear-gradient(135deg,#241C61,#6756DF)] px-6 py-5 shrink-0 relative">
          <button type="button" onClick={onClose} className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/20 text-white uppercase tracking-wider">
              {member ? "Edit Member" : "New Member"}
            </span>
          </div>
          <h2 className="text-[18px] font-extrabold text-white leading-tight">
            {member ? member.name : "Create Team Member"}
          </h2>
          <p className="text-[12px] text-white/80 mt-1">
            {member ? "Update the team member profile and click save." : "Add a new member to the team page."}
          </p>
        </div>

        <form id="team-member-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && <p className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

          <Field label="Cover photo">
            <CoverUpload value={form.coverImage} onChange={url => set("coverImage", url)} />
          </Field>

          <Field label="Full Name" required>
            <input
              autoFocus
              value={form.name}
              onChange={e => set("name", e.target.value)}
              required
              className={inputCls}
              placeholder="e.g. Joaquin Duato"
            />
          </Field>

          <Field label="Position" required>
            <input
              value={form.position}
              onChange={e => set("position", e.target.value)}
              required
              className={inputCls}
              placeholder="e.g. Chairman and Chief Executive Officer"
            />
          </Field>

          <Field label="Category" required>
            <select
              value={form.categoryId}
              onChange={e => set("categoryId", e.target.value)}
              required
              className={inputCls}
            >
              <option value="" disabled>— Select category —</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>

          <Field label="Display order" required>
            <input
              type="number"
              step="1"
              value={form.displayOrder}
              onChange={e => set("displayOrder", e.target.value)}
              className={inputCls}
              placeholder="0"
            />
          </Field>

          <Field label="Short description (optional)">
            <RichTextEditor
              value={form.description}
              onChange={html => set("description", html)}
              placeholder="A short bio…"
              minHeight={160}
            />
          </Field>
        </form>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#DFE2ED] shrink-0">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">Cancel</button>
          <button type="submit" form="team-member-form" disabled={saving} className="px-5 py-2 rounded text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer">
            {saving ? "Saving…" : member ? "Save Changes" : "Create Member"}
          </button>
        </div>
      </div>
    </div>
  )
}
