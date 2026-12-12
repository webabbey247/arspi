import Image from "next/image"
import type { AccountProfile } from "@/services/profile.service"
import { ChangePasswordForm } from "./ChangePasswordForm"
import { MailIcon, RailLine, ROLE_LABELS, dash, type Role } from "./settings-ui"

const JUMP_LINKS = [
  { label: "Your name, photo and bio", target: "settings-profile" },
  { label: "Email, phone and address", target: "settings-contact" },
  { label: "Language, timezone and email opt-in", target: "settings-preferences" },
]

/** How much of the optional profile is filled in, as a ring. */
function CompletenessRing({ value }: { value: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-3.5">
      <svg viewBox="0 0 90 90" className="h-22 w-22 shrink-0" role="img" aria-label={`Profile ${value}% complete`}>
        <circle cx="45" cy="45" r={r} fill="none" stroke="#F0EFFA" strokeWidth="9" />
        <circle
          cx="45" cy="45" r={r} fill="none" strokeWidth="9" strokeLinecap="round"
          stroke={value >= 80 ? "#0ca30c" : "#6655DF"}
          strokeDasharray={`${(c * value) / 100} ${c}`}
          transform="rotate(-90 45 45)"
        />
        <text x="45" y="50" textAnchor="middle" fontSize="17" fontWeight="800" fill="#171C35">{value}%</text>
      </svg>
      <div className="min-w-0">
        <p className="text-[14px] font-bold text-[#171C35]">Profile complete</p>
        <p className="text-[12px] font-bold text-[#8A90A6] mt-0.5">Optional details included</p>
      </div>
    </div>
  )
}

/** Optional fields only — the ring measures how much of the record the
 *  person has chosen to fill in, not whether the account is usable. */
function completenessOf(profile: AccountProfile | null) {
  const optionalFields = [
    profile?.firstName, profile?.lastName, profile?.avatar, profile?.bio,
    profile?.phone, profile?.country, profile?.jobTitle, profile?.organisation,
    profile?.addressLine1, profile?.city, profile?.timezone, profile?.language,
  ]
  return Math.round(
    (optionalFields.filter(f => f !== null && f !== undefined && f !== "").length / optionalFields.length) * 100,
  )
}

/** Rail — who you are, the one security action, and where to go for
 *  everything this screen cannot change. Sticky from xl, so it stays put
 *  while the left column scrolls. */
export function SettingsRail({ profile, role, avatar, initials, displayName }: {
  profile:     AccountProfile | null
  role:        Role
  avatar:      string | null
  initials:    string | undefined
  displayName: string
}) {
  return (
    <aside className="min-w-0 space-y-5 xl:sticky xl:top-6 xl:self-start">

      <section className="rounded-[16px] border border-[#DFE2ED] bg-white p-5">
        <div className="flex items-center gap-3.5">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#EEECFF]">
            {avatar
              ? <Image src={avatar} alt="" fill className="object-cover" />
              : <span className="text-[15px] font-extrabold text-[#6655DF]">{initials}</span>}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] leading-[1.25] tracking-[-0.02em] font-extrabold text-[#171C35] break-words">
              {displayName}
            </p>
            <p className="mt-0.5 text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">
              {ROLE_LABELS[role]}
            </p>
          </div>
        </div>

        <dl className="mt-4">
          <RailLine icon={<MailIcon size={14} />} label="Work email" value={profile?.email ?? "—"} />
          <RailLine
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>}
            label="Organisation" value={dash(profile?.organisation)}
          />
          <RailLine
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>}
            label="Country" value={dash(profile?.country)}
          />
          <RailLine
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
            label="Timezone" value={dash(profile?.timezone)}
          />
        </dl>

        <div className="mt-4 border-t border-dashed border-[#DFE2ED] pt-4">
          <CompletenessRing value={completenessOf(profile)} />
        </div>
      </section>

      <section className="rounded-[16px] border border-[#DFE2ED] bg-white p-5">
        <h2 className="text-[17px] leading-[1.25] tracking-[-0.02em] font-extrabold text-[#171C35]">Change password</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[#69708A]">
          Confirm your current password to set a new one. Use at least 8 characters with an uppercase letter, a number and a special character.
        </p>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      {/* Dashed, because nothing in it is editable here — these are
          pointers to where the change actually happens. */}
      <section className="rounded-[16px] border border-dashed border-[#DFE2ED] bg-white p-5">
        <h2 className="text-[15px] font-extrabold text-[#171C35]">Need a change?</h2>
        <div className="mt-3 -mx-1.5">
          {JUMP_LINKS.map(item => (
            <button
              key={item.target}
              type="button"
              onClick={() => document.getElementById(item.target)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex w-full items-center justify-between gap-3 rounded-[9px] px-1.5 py-2 text-left text-[13.5px] text-[#171C35] hover:bg-[#F5F6FB] cursor-pointer transition-colors"
            >
              {item.label}
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8A90A6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-[#8A90A6]">
          Your role is set by an administrator and cannot be changed here.
        </p>
      </section>
    </aside>
  )
}
