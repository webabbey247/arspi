"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"

import { cn } from "@/lib/utils"
import RichText from "@/components/ui/RichText"
import { computeDurationHours, WORKSHOP_CATEGORY_LABEL, WORKSHOP_CATEGORY_COLOR } from "@/lib/workshop-helpers"
import { DetailPageSkeleton, InlineSkeleton } from "@/components/ui/skeleton"
import { AdminPageHeader, StatTile } from "@/components/admin/AdminKit"
import { TickProgress } from "@/components/ui/TickProgress"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { fmtDate } from "@/lib/format"
import { downloadCsvRows } from "@/lib/csv"
import { toast } from "sonner"
import { verifyPath } from "@/lib/certificate-ref"

// ── Types ─────────────────────────────────────────────────────────────────────

type WorkshopType     = "FREE" | "PAID"
type WorkshopCategory = "SHORT_COURSE" | "WEBINAR" | "MASTERCLASS" | "CONFERENCE" | "WORKSHOP"
type RegistrationStatus = "PENDING" | "CONFIRMED" | "CANCELLED"
type PaymentMethod    = "CARD" | "PAYPAL" | "BANK_TRANSFER" | null

type Workshop = {
  id:          string
  title:       string
  slug:        string
  description: string
  type:        WorkshopType
  category:    WorkshopCategory
  fee:         number
  featured:    boolean
  published:   boolean
  date:        string | null
  startTime:   string
  endTime:     string
  facilitator: string
  capacity:    number | null
  registered:  number
  coverImage:  string | null
  createdAt:   string
  updatedAt:   string
  _count?: { registrations: number }
}

type Registration = {
  id:            string
  firstName:     string
  lastName:      string
  email:         string
  organisation:  string | null
  paymentMethod: PaymentMethod
  status:        RegistrationStatus
  fee:           number
  createdAt:     string
  attendedAt:    string | null
  certificate:   { number: string } | null
}

async function fetchRegistrations(workshopId: string): Promise<Registration[]> {
  const res = await fetch(`/api/workshops/${workshopId}/registrations`)
  if (!res.ok) return []
  const data = await res.json()
  return data.registrations ?? []
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<RegistrationStatus, string> = {
  CONFIRMED: "bg-emerald-50 text-emerald-700",
  PENDING:   "bg-amber-50 text-amber-700",
  CANCELLED: "bg-red-50 text-red-600",
}

const PAYMENT_LABELS: Record<string, string> = {
  CARD:          "Card",
  PAYPAL:        "PayPal",
  BANK_TRANSFER: "Bank Transfer",
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  })
}

function exportCSV(registrations: Registration[], workshopTitle: string) {
  const headers = ["First Name", "Last Name", "Email", "Organisation", "Payment Method", "Status", "Fee", "Registered At", "Attended", "Certificate No."]
  const rows = registrations.map(r => [
    r.firstName,
    r.lastName,
    r.email,
    r.organisation ?? "",
    r.paymentMethod ? PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod : "—",
    r.status,
    r.fee.toString(),
    fmtDateTime(r.createdAt),
    r.attendedAt ? "Yes" : "",
    r.certificate?.number ?? "",
  ])
  downloadCsvRows(`${workshopTitle.replace(/\s+/g, "-").toLowerCase()}-registrations.csv`, headers, rows)
}

// ── InfoRow ───────────────────────────────────────────────────────────────────

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 py-3 border-b border-[#F0EFFA] last:border-none">
      <span className="w-32 shrink-0 text-[12px] font-medium text-[#8A90A6] uppercase tracking-wide pt-0.5">
        {label}
      </span>
      <span className="text-[13px] text-[#171C35] flex-1">{value ?? <span className="text-[#8A90A6]">—</span>}</span>
    </div>
  )
}

// ── StatCard ──────────────────────────────────────────────────────────────────

// ── Page ──────────────────────────────────────────────────────────────────────

export default function WorkshopDetailPage() {
  const { id }  = useParams<{ id: string }>()
  const router  = useRouter()

  const [workshop,      setWorkshop]      = useState<Workshop | null>(null)
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [loading,       setLoading]       = useState(true)
  const [regLoading,    setRegLoading]    = useState(true)
  const [attendanceBusy, setAttendanceBusy] = useState(false)
  const [withdrawTarget, setWithdrawTarget] = useState<Registration | null>(null)

  // Fetch workshop + registrations in parallel
  useEffect(() => {
    async function loadWorkshop() {
      try {
        const res = await fetch(`/api/workshops/${id}`)
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          toast.error(err.error ?? `Error ${res.status}`)
          return
        }
        const data = await res.json()
        setWorkshop(data.workshop)
      } catch {
        toast.error("Failed to load workshop")
      } finally {
        setLoading(false)
      }
    }

    async function loadRegistrations() {
      try {
        setRegistrations(await fetchRegistrations(id))
      } catch {
        // non-critical
      } finally {
        setRegLoading(false)
      }
    }

    loadWorkshop()
    loadRegistrations()
  }, [id])

  // ── Derived analytics ───────────────────────────────────────────────────────

  const totalRegistered = registrations.length
  const confirmed       = registrations.filter(r => r.status === "CONFIRMED").length
  const pending         = registrations.filter(r => r.status === "PENDING").length
  const revenue         = registrations
    .filter(r => r.status === "CONFIRMED")
    .reduce((sum, r) => sum + r.fee, 0)

  /** Marking attended issues and emails each certificate; unmarking
   *  withdraws it. The server ignores anyone not confirmed. */
  async function saveAttendance(ids: string[], attended: boolean) {
    setAttendanceBusy(true)
    try {
      const res  = await fetch(`/api/workshops/${id}/attendance`, {
        method:  "PATCH",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ registrationIds: ids, attended }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data.error ?? "Could not update attendance."); return }
      toast.success(attended
        ? data.issued > 0
          ? `${data.issued} certificate${data.issued === 1 ? "" : "s"} issued and emailed.`
          : "Attendance saved."
        : data.withdrawn > 0 ? "Attendance removed and certificate withdrawn." : "Attendance removed.")
      setRegistrations(await fetchRegistrations(id))
    } catch {
      toast.error("Could not update attendance.")
    } finally {
      setAttendanceBusy(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading) {
    return <DetailPageSkeleton />
  }

  if (!workshop) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto">
        <div className="h-64 flex items-center justify-center text-[#8A90A6] text-[13px]">
          Workshop not found.
        </div>
      </div>
    )
  }

  const registrationCount = workshop._count?.registrations ?? totalRegistered

  // Attendance opens on the workshop day (dates are stored as midnight).
  const attendanceOpen   = !workshop.date || new Date(workshop.date).getTime() <= Date.now()
  const attendedCount    = registrations.filter(r => r.attendedAt).length
  const awaitingMarking  = registrations.filter(r => r.status === "CONFIRMED" && !r.attendedAt).map(r => r.id)

  function attendanceControl(r: Registration) {
    if (r.status !== "CONFIRMED") return <span className="text-[#8A90A6]">—</span>
    const attended = !!r.attendedAt
    return (
      <div className="flex flex-col gap-0.5">
        <label
          className={cn("inline-flex items-center gap-2 text-[12px] font-medium", attendanceOpen || attended ? "text-[#171C35] cursor-pointer" : "text-[#8A90A6] cursor-not-allowed")}
          title={attendanceOpen ? undefined : "Available from the workshop date"}
        >
          <input
            type="checkbox"
            checked={attended}
            disabled={attendanceBusy || (!attended && !attendanceOpen)}
            onChange={() => {
              if (!attended) saveAttendance([r.id], true)
              else if (r.certificate) setWithdrawTarget(r)
              else saveAttendance([r.id], false)
            }}
            className="h-4 w-4 accent-[#6655DF] cursor-pointer disabled:cursor-not-allowed"
          />
          Attended
        </label>
        {r.certificate && (
          <a
            href={verifyPath(r.certificate.number)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-mono text-[#6655DF] hover:underline"
          >
            {r.certificate.number}
          </a>
        )}
      </div>
    )
  }
  const fillPct = workshop.capacity !== null && workshop.capacity > 0
    ? Math.min(100, Math.round((registrationCount / workshop.capacity) * 100))
    : 0

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-350 mx-auto space-y-5">

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/administrator/workshops")}
            className="w-8 h-8 flex items-center justify-center rounded-[8px] border border-[#DFE2ED] bg-white text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <AdminPageHeader
              title={workshop.title}
              description={`Created ${fmtDate(workshop.createdAt, "TBA")}`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {registrations.length > 0 && (
            <button
              onClick={() => exportCSV(registrations, workshop.title)}
              className="h-8 px-3.5 rounded-[8px] border border-[#DFE2ED] bg-white text-[#69708A] text-[13px] font-medium hover:border-[#6655DF] hover:text-[#6655DF] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Analytics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Registered" value={totalRegistered}
          motif="dots" accent="text-[#6655DF]" tone="bg-[#EEECFF] text-[#6655DF]"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>}
          breakdown={[
            { label: "confirmed", value: confirmed, tone: "emerald" },
            { label: "pending",   value: pending,   tone: "amber" },
          ]}
        />
        <StatTile
          label="Seats filled"
          value={workshop.capacity ? `${Math.round((totalRegistered / workshop.capacity) * 100)}%` : "\u2014"}
          motif="rings" accent="text-amber-600" tone="bg-amber-50 text-amber-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
          hint={workshop.capacity
            ? `${Math.max(0, workshop.capacity - totalRegistered)} of ${workshop.capacity} left`
            : "No capacity set"}
        />
        <StatTile
          label="Revenue" value={workshop.fee > 0 ? `$${revenue.toLocaleString()}` : "\u2014"}
          motif="hatch" accent="text-emerald-600" tone="bg-emerald-50 text-emerald-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
          hint={workshop.fee > 0 ? `From ${confirmed} confirmed` : "Free workshop"}
        />
        <StatTile
          label="Awaiting action" value={pending}
          motif="waves" accent="text-sky-600" tone="bg-sky-50 text-sky-600"
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
          hint={workshop.fee > 0 ? "Awaiting payment" : "Awaiting confirmation"}
        />
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Left — workshop info */}
        <div className="col-span-1 lg:col-span-2 space-y-5">

          {/* Details card */}
          <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFFA]">
              <h2 className="text-[14px] font-bold text-[#171C35]">Workshop Details</h2>
            </div>
            <div className="px-5">
              <InfoRow label="Title"       value={workshop.title} />
              <InfoRow label="Slug"        value={<span className="font-mono text-[12px] text-[#69708A]">{workshop.slug}</span>} />
              <InfoRow label="Category"    value={
                <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold", WORKSHOP_CATEGORY_COLOR[workshop.category])}>
                  {WORKSHOP_CATEGORY_LABEL[workshop.category]}
                </span>
              } />
              <InfoRow label="Type"        value={
                <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold",
                  workshop.type === "FREE" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"
                )}>
                  {workshop.type === "FREE" ? "Free" : "Paid"}
                </span>
              } />
              <InfoRow label="Fee"         value={workshop.fee > 0 ? `$${workshop.fee}` : "Free"} />
              <InfoRow label="Date"        value={fmtDate(workshop.date, "TBA")} />
              <InfoRow label="Time"        value={workshop.startTime && workshop.endTime ? `${workshop.startTime} – ${workshop.endTime}` : "—"} />
              <InfoRow label="Duration"    value={(() => {
                const d = computeDurationHours(workshop.startTime, workshop.endTime)
                return d !== null ? `${d} hour${d === 1 ? "" : "s"}` : "—"
              })()} />
              <InfoRow label="Facilitator" value={workshop.facilitator || "—"} />
              <InfoRow label="Capacity"    value={workshop.capacity !== null ? `${workshop.capacity} seats` : "Uncapped"} />
            </div>
          </div>

        
        </div>

        {/* Right — status + capacity */}
        <div className="space-y-5">

          {/* Description */}
          <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFFA]">
              <h2 className="text-[14px] font-bold text-[#171C35]">Description</h2>
            </div>
            <div className="px-5 py-4">
              <RichText value={workshop.description} className="text-[13px] text-[#171C35] leading-relaxed" />
            </div>
          </div>

          {/* Status card */}
          <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFFA]">
              <h2 className="text-[14px] font-bold text-[#171C35]">Status</h2>
            </div>
            <div className="p-5 space-y-4">
              {[
                {
                  label: "Published",
                  value: (
                    <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold",
                      workshop.published ? "bg-emerald-50 text-emerald-700" : "bg-[#F5F6FB] text-[#69708A]"
                    )}>
                      {workshop.published ? "Published" : "Draft"}
                    </span>
                  ),
                },
                {
                  label: "Featured",
                  value: (
                    <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold",
                      workshop.featured ? "bg-amber-50 text-amber-700" : "bg-[#F5F6FB] text-[#69708A]"
                    )}>
                      {workshop.featured ? "Yes" : "No"}
                    </span>
                  ),
                },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[13px] text-[#69708A]">{label}</span>
                  {value}
                </div>
              ))}
            </div>
          </div>

          {/* Capacity card */}
          <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#F0EFFA]">
              <h2 className="text-[14px] font-bold text-[#171C35]">Capacity</h2>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-end justify-between">
                <span className="text-[26px] font-extrabold text-[#171C35] leading-tight">{registrationCount}</span>
                <span className="text-[13px] text-[#8A90A6] mb-1">/ {workshop.capacity}</span>
              </div>
              {/* The one plain fill-bar left in the workspace; every other
                  meter is the tick style, in both the student and admin
                  workspaces. A nearly-full workshop is a good outcome, so
                  90%+ reads as success rather than as a warning. */}
              <TickProgress value={fillPct} ticks={30} tone={fillPct >= 90 ? "success" : "brand"} />
              <p className="text-[12px] text-[#8A90A6]">
                {workshop.capacity !== null
                  ? `${fillPct}% full · ${Math.max(0, workshop.capacity - registrationCount)} seats remaining`
                  : `${registrationCount} registered · uncapped`}
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Registrations table */}
      <div className="rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F0EFFA] flex items-center justify-between">
          <p className="text-[14px] font-bold text-[#171C35]">
            Registrations
            {!regLoading && (
              <span className="ml-2 text-[#171C35]">{totalRegistered}</span>
            )}
            {!regLoading && attendedCount > 0 && (
              <span className="ml-2 text-[12px] font-medium text-[#69708A]">· {attendedCount} attended</span>
            )}
          </p>
          <div className="flex items-center gap-4">
            {!regLoading && attendanceOpen && awaitingMarking.length > 0 && (
              <button
                onClick={() => saveAttendance(awaitingMarking, true)}
                disabled={attendanceBusy}
                className="text-[11px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Mark all confirmed as attended ({awaitingMarking.length})
              </button>
            )}
            {!regLoading && registrations.length > 0 && (
              <button
                onClick={() => exportCSV(registrations, workshop.title)}
                className="text-[11px] font-semibold text-[#6655DF] hover:text-[#2C2368] transition-colors cursor-pointer"
              >
                Export CSV
              </button>
            )}
          </div>
        </div>
        {!regLoading && !attendanceOpen && registrations.some(r => r.status === "CONFIRMED") && (
          <p className="px-5 py-2.5 border-b border-[#F0EFFA] bg-[#FAFAFF] text-[12px] text-[#69708A]">
            Attendance can be marked from the workshop date. Marking someone as attended issues and emails their certificate of participation.
          </p>
        )}

        {regLoading ? (
          <InlineSkeleton rows={3} />
        ) : registrations.length === 0 ? (
          <div className="p-8 flex items-center justify-center text-[13px] text-[#8A90A6]">
            No registrations yet.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-[#F0EFFA]">
                    {["Name", "Email", "Organisation", "Payment", "Status", "Fee", "Registered", "Attendance"].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-[11px] font-bold text-[#8A90A6] uppercase tracking-wide whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((r, i) => (
                    <tr
                      key={r.id}
                      className={cn("border-b border-[#F0EFFA] last:border-none hover:bg-[#FAFAFF] transition-colors", i % 2 === 0 ? "" : "bg-[#FAFAFF]/40")}
                    >
                      <td className="px-4 py-3 font-medium text-[#171C35] whitespace-nowrap">
                        {r.firstName} {r.lastName}
                      </td>
                      <td className="px-4 py-3 text-[#69708A]">{r.email}</td>
                      <td className="px-4 py-3 text-[#69708A]">{r.organisation ?? <span className="text-[#8A90A6]">—</span>}</td>
                      <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">
                        {r.paymentMethod ? PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod : <span className="text-[#8A90A6]">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold", STATUS_COLORS[r.status])}>
                          {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">
                        {r.fee > 0 ? `$${r.fee}` : <span className="text-emerald-700 font-medium">Free</span>}
                      </td>
                      <td className="px-4 py-3 text-[#69708A] whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{attendanceControl(r)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden flex flex-col">
              {registrations.map(r => (
                <div key={r.id} className="px-4 py-4 border-b border-[#F0EFFA] last:border-none flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#171C35] text-[14px] leading-tight truncate">{r.firstName} {r.lastName}</p>
                      <p className="text-[12px] text-[#8A90A6] mt-0.5 truncate">{r.email}</p>
                    </div>
                    <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0", STATUS_COLORS[r.status])}>
                      {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Organisation</dt>
                      <dd className="text-[#171C35] font-medium truncate">{r.organisation ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Payment</dt>
                      <dd className="text-[#171C35] font-medium">
                        {r.paymentMethod ? PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Fee</dt>
                      <dd className="text-[#171C35] font-medium">
                        {r.fee > 0 ? `$${r.fee}` : <span className="text-emerald-700">Free</span>}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">Registered</dt>
                      <dd className="text-[#171C35] font-medium">{fmtDateTime(r.createdAt)}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold mb-1">Attendance</dt>
                      <dd>{attendanceControl(r)}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {withdrawTarget && (
        <ConfirmDialog
          confirmLabel="Withdraw"
          message={`Remove ${withdrawTarget.firstName} ${withdrawTarget.lastName}'s attendance? Their certificate ${withdrawTarget.certificate?.number ?? ""} will be withdrawn and its verification link will stop working.`}
          onConfirm={() => { const r = withdrawTarget; setWithdrawTarget(null); saveAttendance([r.id], false) }}
          onCancel={() => setWithdrawTarget(null)}
        />
      )}
    </div>
  )
}
