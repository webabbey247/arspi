"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { AdminPageHeader, FilterSelect, RowActions, RowIcon, SearchInput, StatTile, copyToClipboard } from "@/components/admin/AdminKit"
import { SkeletonCardList, TableSkeletonRows } from "@/components/ui/skeleton"
import { BUDGETS, SERVICE_AREAS } from "@/lib/consulting"
import { datedCsvName, downloadCsv } from "@/lib/csv"
import { fmtDate } from "@/lib/format"
import ConsultationDetail from "./_components/ConsultationDetail"
import { replyHref, type Consultation } from "./_components/types"

const PAGE_SIZE = 20
const ALL = "ALL"
const WEEK_MS = 7 * 86_400_000

const optionsOf = (values: readonly string[], all: string) =>
  [{ value: ALL, label: all }, ...values.map(v => ({ value: v, label: v }))]

const CSV_COLUMNS = [
  { header: "Full name",    value: (c: Consultation) => c.fullName },
  { header: "Organisation", value: (c: Consultation) => c.organisation },
  { header: "Email",        value: (c: Consultation) => c.email },
  { header: "Phone",        value: (c: Consultation) => c.phone ?? "" },
  { header: "Service area", value: (c: Consultation) => c.serviceArea },
  { header: "Timeline",     value: (c: Consultation) => c.timeline },
  { header: "Budget",       value: (c: Consultation) => c.budget },
  { header: "Message",      value: (c: Consultation) => c.message },
  { header: "Received",     value: (c: Consultation) => c.createdAt },
]

/** Proposal requests from the public Consulting page. */
export default function AdminConsultationsPage() {
  const [requests, setRequests] = useState<Consultation[]>([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")
  const [area, setArea]         = useState<string>(ALL)
  const [budget, setBudget]     = useState<string>(ALL)
  const [page, setPage]         = useState(1)
  const [reading, setReading]   = useState<Consultation | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch("/api/admin/consultations")
      const data = await res.json().catch(() => ({}))
      if (res.ok) setRequests(data.consultations ?? [])
      else toast.error(data.error ?? "Could not load the requests.")
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return requests.filter(c =>
      (area === ALL || c.serviceArea === area) &&
      (budget === ALL || c.budget === budget) &&
      (!q || [c.fullName, c.organisation, c.email, c.message].some(v => v.toLowerCase().includes(q))),
    )
  }, [requests, search, area, budget])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const shown      = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const filterBy   = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1) }

  const stats = useMemo(() => {
    const since  = Date.now() - WEEK_MS
    const counts = new Map<string, number>()
    for (const c of requests) counts.set(c.serviceArea, (counts.get(c.serviceArea) ?? 0) + 1)
    const [topArea, topCount] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["—", 0]
    return {
      week:    requests.filter(c => new Date(c.createdAt).getTime() >= since).length,
      soon:    requests.filter(c => c.timeline === "Within 1 month").length,
      topArea, topCount,
    }
  }, [requests])

  const actions = (c: Consultation) => [
    { label: "View request",   icon: RowIcon.view, onSelect: () => setReading(c) },
    { label: "Reply by email", icon: RowIcon.mail, onSelect: () => { window.location.href = replyHref(c) } },
    { label: "Copy email",     icon: RowIcon.copy, onSelect: () => copyToClipboard(c.email, () => toast.success("Email copied."), () => toast.error("Could not copy the email.")) },
  ]

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
      <AdminPageHeader title="Consultations" description="Proposal requests from the Consulting page on the public website." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 mt-6">
        <StatTile
          label="Requests" value={requests.length} loading={loading}
          motif="dots" accent="text-[#6655DF]" tone="bg-[#EEECFF] text-[#6655DF]"
          icon={RowIcon.mail} hint="Every request received"
        />
        <StatTile
          label="Last 7 days" value={stats.week} loading={loading}
          motif="waves" accent="text-sky-600" tone="bg-sky-50 text-sky-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          hint="Received this past week"
        />
        <StatTile
          label="Starting soon" value={stats.soon} loading={loading}
          motif="rings" accent="text-amber-600" tone="bg-amber-50 text-amber-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>}
          hint="Want to start within a month"
        />
        <StatTile
          label="Most requested" value={stats.topCount} loading={loading}
          motif="hatch" accent="text-emerald-600" tone="bg-emerald-50 text-emerald-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>}
          hint={stats.topArea}
        />
      </div>

      <div className="rounded-[16px] border border-[#DFE2ED] overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2 px-3 sm:px-4 py-3 bg-white border-b border-[#DFE2ED]">
          <SearchInput value={search} onChange={filterBy(setSearch)} placeholder="Search name, organisation, email…" className="lg:w-80" />
          <div className="lg:ml-auto flex flex-wrap items-center gap-2">
            <FilterSelect label="Filter by service area" value={area} options={optionsOf(SERVICE_AREAS, "All service areas")} onChange={filterBy(setArea)} menuWidth="w-80" />
            <FilterSelect label="Filter by budget" value={budget} options={optionsOf(BUDGETS, "All budgets")} onChange={filterBy(setBudget)} />
            <button
              onClick={() => downloadCsv(datedCsvName("consultations"), CSV_COLUMNS, filtered)}
              disabled={loading || filtered.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
            >
              {RowIcon.download} Export CSV
            </button>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="bg-[#FAFAFF] border-b border-[#DFE2ED]">
                {["Requester", "Organisation", "Service area", "Timeline", "Budget", "Received", ""].map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-[11px] font-bold text-[#8A90A6] tracking-[0.5px] uppercase whitespace-nowrap">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows colSpan={7} />
              ) : shown.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[#8A90A6]">{requests.length ? "No requests match your search." : "No proposal requests yet."}</td></tr>
              ) : shown.map(c => (
                <tr key={c.id} className="border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF] transition-colors align-top">
                  <td className="px-4 py-3 min-w-52">
                    <button type="button" onClick={() => setReading(c)} className="font-semibold text-[#171C35] hover:text-[#6655DF] text-left cursor-pointer">{c.fullName}</button>
                    <div className="text-[#69708A] mt-0.5">{c.email}</div>
                  </td>
                  <td className="px-4 py-3 text-[#171C35] min-w-40">{c.organisation}</td>
                  <td className="px-4 py-3 min-w-48">
                    <span className="px-2 py-0.5 rounded-full bg-[#EEECFF] text-[#6655DF] text-[11px] font-semibold">{c.serviceArea}</span>
                  </td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{c.timeline}</td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{c.budget}</td>
                  <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{fmtDate(c.createdAt)}</td>
                  <td className="px-4 py-3"><div className="flex justify-end"><RowActions label={`Actions for ${c.fullName}`} items={actions(c)} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards — mobile */}
        <div className="md:hidden flex flex-col">
          {loading ? (
            <SkeletonCardList />
          ) : shown.length === 0 ? (
            <div className="px-4 py-10 text-center text-[#8A90A6] text-[13px]">{requests.length ? "No requests match your search." : "No proposal requests yet."}</div>
          ) : shown.map(c => (
            <div key={c.id} className="px-4 py-4 border-b border-[#F0EFFA] last:border-none flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#171C35] text-[14px] leading-tight truncate">{c.fullName}</p>
                  <p className="text-[12px] text-[#8A90A6] mt-0.5 truncate">{c.organisation} · {c.email}</p>
                </div>
                <RowActions label={`Actions for ${c.fullName}`} items={actions(c)} />
              </div>
              <span className="self-start px-2 py-0.5 rounded-full bg-[#EEECFF] text-[#6655DF] text-[11px] font-semibold">{c.serviceArea}</span>
              <dl className="grid grid-cols-3 gap-x-3 text-[12px]">
                {([["Timeline", c.timeline], ["Budget", c.budget], ["Received", fmtDate(c.createdAt)]] as const).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">{label}</dt>
                    <dd className="text-[#171C35] font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#FAFAFF] border-t border-[#DFE2ED]">
          <p className="text-[11px] text-[#8A90A6]">
            Showing <span className="font-semibold text-[#69708A]">{filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}</span>
            {filtered.length > 0 && <>–<span className="font-semibold text-[#69708A]">{Math.min(page * PAGE_SIZE, filtered.length)}</span></>}
            {" "}of <span className="font-semibold text-[#69708A]">{filtered.length}</span> {filtered.length === 1 ? "request" : "requests"}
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

      {reading && <ConsultationDetail request={reading} onClose={() => setReading(null)} />}
    </div>
  )
}
