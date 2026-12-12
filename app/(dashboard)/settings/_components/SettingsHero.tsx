import Image from "next/image"
import { cn } from "@/lib/utils"
import type { AccountProfile } from "@/services/profile.service"
import type { AvatarApi } from "./AvatarUploader"
import { MailIcon, ROLE_ICONS, ROLE_LABELS, type Role } from "./settings-ui"

/** Animated aurora backdrop for the settings banner. CSS gradients and a slow
 *  transform rather than a GIF: no asset to ship, sharp at any size, and it
 *  honours prefers-reduced-motion for free via the motion-safe variant. */
const AURORA =
  "[background-image:radial-gradient(60%_80%_at_15%_20%,rgba(168,139,255,0.55),transparent_60%)," +
  "radial-gradient(50%_70%_at_85%_30%,rgba(97,196,255,0.45),transparent_60%)," +
  "radial-gradient(60%_90%_at_60%_100%,rgba(255,170,120,0.35),transparent_60%)]"

/** Faint dot grid, the texture most SaaS settings pages use behind a hero. */
const DOTS =
  "[background-image:radial-gradient(rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:18px_18px]"

/** Hero — the band is filled rather than used as a strip with the avatar
 *  hanging off it, so the whole card carries the identity. */
export function SettingsHero({ profile, role, displayName, initials, avatar: { avatar, uploading, pick } }: {
  profile:     AccountProfile | null
  role:        Role
  displayName: string
  initials:    string | undefined
  avatar:      AvatarApi
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-[16px] bg-[#0E1230] px-5 sm:px-7 py-6 sm:py-7", DOTS)}>
      <div className={cn("absolute inset-0 opacity-70 blur-2xl motion-safe:animate-[pulse_9s_ease-in-out_infinite]", AURORA)} />

      <div className="relative flex flex-wrap items-center gap-4 sm:gap-5">
        <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-white ring-1 ring-white/25">
          {avatar ? (
            <Image src={avatar} alt="" fill className="object-cover" />
          ) : (
            <span className="text-[20px] font-extrabold text-[#6655DF]">{initials}</span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <span className="block text-[11px] tracking-[0.12em] uppercase font-extrabold text-white/60">Settings</span>
          <h2 className="mt-1 break-words text-[clamp(22px,2.6vw,30px)] leading-[1.1] tracking-[-0.03em] font-extrabold text-white">
            {displayName}
          </h2>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-bold text-white/85 ring-1 ring-white/15">
              <MailIcon size={13} />
              {profile?.email ?? "—"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-bold text-white/85 ring-1 ring-white/15">
              {ROLE_ICONS[role]}
              {ROLE_LABELS[role]}
            </span>
            {profile?.jobTitle ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-bold text-white/85 ring-1 ring-white/15">
                {profile.jobTitle}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={pick}
          disabled={uploading}
          className="flex h-9 shrink-0 items-center gap-1.5 self-start rounded-[10px] bg-white/10 px-3.5 text-[13px] font-bold text-white ring-1 ring-white/20 hover:bg-white/20 disabled:opacity-50 cursor-pointer transition-colors"
        >
          {uploading ? "Uploading…" : avatar ? "Replace photo" : "Add photo"}
        </button>
      </div>
    </div>
  )
}
