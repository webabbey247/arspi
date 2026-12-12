import { ShieldCheck, GraduationCap, User as UserIcon } from "lucide-react"
import type { AccountProfile } from "@/services/profile.service"

/** Presentational vocabulary shared by every settings panel. */

export type Role = "ADMIN" | "INSTRUCTOR" | "USER"

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN:      "Admin",
  INSTRUCTOR: "Instructor",
  USER:       "Student",
}

export const ROLE_ICONS: Record<Role, React.ReactNode> = {
  ADMIN:      <ShieldCheck className="w-3 h-3" />,
  INSTRUCTOR: <GraduationCap className="w-3 h-3" />,
  USER:       <UserIcon className="w-3 h-3" />,
}

// ── Shared input classes ──────────────────────────────────────────────────────

/** Not AdminKit's `inputCls`: this one also styles read-only fields, which the
 *  learner profile form relies on for the locked name inputs. */
export const inputCls =
  "w-full px-3 py-2.5 rounded-[10px] border border-[#DFE2ED] text-[13px] text-[#171C35] bg-white " +
  "focus:outline-none focus:ring-2 focus:ring-[#6655DF]/20 focus:border-[#6655DF] transition-colors " +
  "placeholder:text-[#8A90A6] disabled:bg-[#F5F6FB] disabled:text-[#8A90A6] " +
  "read-only:bg-[#F5F6FB] read-only:text-[#8A90A6] read-only:cursor-not-allowed read-only:focus:ring-0 read-only:focus:border-[#DFE2ED]"
export const labelCls = "block text-[11px] font-semibold text-[#69708A] mb-1.5 uppercase tracking-[0.5px]"
export const primaryBtnCls =
  "px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer transition-colors"

// ── Formatting ────────────────────────────────────────────────────────────────

export const dash = (v: string | number | null | undefined) =>
  v === null || v === undefined || v === "" ? "—" : String(v)

/** Date only, for account facts. Empty string means the value never loaded,
 *  which is different from a date we have and should not be dressed up.
 *  Not lib/format's fmtDate: that pads the day ("05 Dec"), this does not. */
export function fmtDay(iso: string | null | undefined) {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/** Name initials, or the email's first letter when there is no name. */
export function initialsOf(profile: AccountProfile | null) {
  if (!profile) return "?"
  return (profile.firstName || profile.lastName)
    ? [profile.firstName, profile.lastName].filter(Boolean).map(s => s![0]?.toUpperCase()).join("")
    : profile.email[0]?.toUpperCase()
}

// ── Cards and facts ───────────────────────────────────────────────────────────

/** A titled card with an icon and a note — the unit every settings panel is
 *  built from, matching the console's Section. */
export function Section({
  id, icon, eyebrow, title, note, action, children,
}: {
  id?: string
  icon: React.ReactNode; eyebrow: string; title: string; note?: string
  action?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <section id={id} className="min-w-0 scroll-mt-6 rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
      <div className="px-5 sm:px-6 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">
              <span className="text-[#6655DF]">{icon}</span>
              {eyebrow}
            </p>
            <h2 className="mt-2 text-[20px] leading-[1.25] tracking-[-0.02em] font-extrabold text-[#171C35]">{title}</h2>
            {note && <p className="mt-1.5 max-w-prose text-[13.5px] leading-relaxed text-[#69708A]">{note}</p>}
          </div>
          {action}
        </div>
        {/* Dashed, so the intro reads as a preamble to the card rather than as
            another banded header like the tables elsewhere. */}
        <div className="mt-5 border-t border-dashed border-[#DFE2ED]" />
      </div>
      <div className="px-5 sm:px-6 py-5">{children}</div>
    </section>
  )
}

/** A card for the operator view: title and one line of explanation over the
 *  content, so the operator screen reads as account administration and not
 *  as a profile. */
export function OpsCard({
  title, note, children,
}: {
  title: string; note?: string; children: React.ReactNode
}) {
  return (
    <section className="min-w-0 rounded-[16px] border border-[#DFE2ED] bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-[#F0EFFA]">
        <h2 className="text-[15px] font-extrabold text-[#171C35]">{title}</h2>
        {note && <p className="mt-0.5 text-[13px] text-[#69708A]">{note}</p>}
      </div>
      <div className="px-5 py-5">{children}</div>
    </section>
  )
}

/** Uppercase label over a value. The value size differs between the operator
 *  record (14.5px) and the learner record (14px). */
export function Fact({ label, value, valueCls = "text-[14px]" }: { label: string; value: React.ReactNode; valueCls?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">{label}</dt>
      <dd className={`mt-1 ${valueCls} font-bold text-[#171C35] break-words`}>{value}</dd>
    </div>
  )
}

/** Icon + label on the left, value hard right — the rail's list row. */
export function RailLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#F0EFFA] py-2.5 last:border-none">
      <dt className="flex items-center gap-2 text-[13px] text-[#69708A]">
        <span className="shrink-0 text-[#8A90A6]">{icon}</span>
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-[13px] font-bold text-[#171C35]">{value}</dd>
    </div>
  )
}

/** Icon chip beside a label/value, for contact details. */
export function ContactTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[12px] border border-[#DFE2ED] bg-[#FAFAFF] px-4 py-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-white text-[#6655DF] ring-1 ring-[#DFE2ED]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">{label}</p>
        <p className="mt-0.5 text-[14px] font-bold text-[#171C35] break-words">{value}</p>
      </div>
    </div>
  )
}

// ── Icons used in more than one panel ─────────────────────────────────────────

type IconProps = { size: number; strokeWidth?: string }
const iconAttrs = (size: number, strokeWidth: string) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
})

export function MailIcon({ size, strokeWidth = "2.1" }: IconProps) {
  return <svg {...iconAttrs(size, strokeWidth)}><path d="M4 4h16v16H4z"/><polyline points="4 7 12 13 20 7"/></svg>
}

export function PinIcon({ size, strokeWidth = "2.1" }: IconProps) {
  return <svg {...iconAttrs(size, strokeWidth)}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/></svg>
}

export function PencilIcon({ size, strokeWidth = "2.1" }: IconProps) {
  return <svg {...iconAttrs(size, strokeWidth)}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
}
