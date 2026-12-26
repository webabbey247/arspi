import type { AccountProfile } from "@/services/profile.service"
import type { AvatarApi } from "./AvatarUploader"
import { ContactInfoForm } from "./ContactInfoForm"
import { DangerZone } from "./DangerZone"
import { PreferencesForm } from "./PreferencesForm"
import { ProfileForm } from "./ProfileForm"
import { SettingsRail } from "./SettingsRail"
import type { ProfileValues } from "./useProfileForm"
import {
  ContactTile, Fact, MailIcon, PinIcon, ROLE_LABELS, Section, dash, type Role,
} from "./settings-ui"

/** Learner view — two columns from xl: everything editable on the left, a
 *  rail on the right. Below xl it collapses to one column, rail last. */
export function LearnerSettings({
  profile, setProfile, role, fullName, displayName, initials, profileDefaults, avatar,
}: {
  profile:         AccountProfile | null
  setProfile:      (p: AccountProfile) => void
  role:            Role
  fullName:        string
  displayName:     string
  initials:        string | undefined
  profileDefaults: ProfileValues
  avatar:          AvatarApi
}) {
  return (
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="min-w-0 space-y-5">

        <Section
          id="settings-profile"
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>}
          eyebrow="Your record"
          title="How you appear across the platform"
          note="These details show on your certificates, on discussion posts and to the facilitators of anything you enroll in."
        >
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            <Fact label="Full name"    value={dash(fullName)} />
            <Fact label="Email"        value={profile?.email ?? "–"} />
            <Fact label="Role"         value={ROLE_LABELS[role]} />
            <Fact label="Job title"    value={dash(profile?.jobTitle)} />
            <Fact label="Organization" value={dash(profile?.organisation)} />
            <Fact label="Language"     value={dash(profile?.language)} />
          </dl>
          {profile?.bio ? (
            <blockquote className="mt-5 border-l-2 border-[#6655DF] pl-4 text-[14px] leading-relaxed text-[#69708A] italic">
              {profile.bio}
            </blockquote>
          ) : null}
        </Section>

        <Section
          icon={<MailIcon size={15} />}
          eyebrow="Reach you"
          title="Where we send things"
          note="Receipts, certificates and account notices go here."
        >
          <div className="grid gap-2.5">
            <ContactTile icon={<MailIcon size={14} />} label="Email" value={profile?.email ?? "–"} />
            <ContactTile
              icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.26-1.26a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/></svg>}
              label="Phone" value={dash(profile?.phone)}
            />
            <ContactTile
              icon={<PinIcon size={14} />}
              label="Location"
              value={[profile?.city, profile?.state, profile?.country].filter(Boolean).join(", ") || "–"}
            />
          </div>
        </Section>

        <ProfileForm
          profile={profile} setProfile={setProfile} profileDefaults={profileDefaults}
          avatar={avatar} initials={initials}
        />
        <ContactInfoForm profile={profile} setProfile={setProfile} />
        <PreferencesForm profile={profile} setProfile={setProfile} />

        <Section
          eyebrow="Billing"
          title="Payments and invoices"
          note="Receipts for anything you have paid for on the platform."
          icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>}
        >
          <div className="flex flex-col items-center text-center py-10 px-4">
            <div className="w-14 h-14 rounded-full bg-[#F5F6FB] flex items-center justify-center mb-3">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8A90A6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="6" width="20" height="14" rx="2"/>
                <line x1="2" y1="10" x2="22" y2="10"/>
                <line x1="6" y1="15" x2="10" y2="15"/>
              </svg>
            </div>
            <h3 className="font-heading text-[14px] font-semibold text-[#171C35]">No billing on file</h3>
            <p className="text-[12px] text-[#8A90A6] mt-1 max-w-sm">
              When you purchase a program or workshop, your receipts and payment methods will appear here.
            </p>
          </div>
        </Section>

        <DangerZone />
      </div>

      <SettingsRail
        profile={profile} role={role} avatar={avatar.avatar}
        initials={initials} displayName={displayName}
      />
    </div>
  )
}
