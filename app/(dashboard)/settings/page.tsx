"use client"

import { SettingsSkeleton } from "@/components/ui/skeleton"
import { fullName as fullNameOf } from "@/lib/person"
import type { AccountProfile } from "@/services/profile.service"
import { useAvatar } from "./_components/AvatarUploader"
import { LearnerSettings } from "./_components/LearnerSettings"
import { OperatorSettings } from "./_components/OperatorSettings"
import { SettingsHero } from "./_components/SettingsHero"
import { initialsOf, type Role } from "./_components/settings-ui"
import { useAccount } from "./_components/useAccount"
import type { ProfileValues } from "./_components/useProfileForm"

export default function SettingsPage() {
  const { profile, setProfile, role, loading, profileDefaults } = useAccount()
  if (loading) return <SettingsSkeleton />
  return <Settings profile={profile} setProfile={setProfile} role={role} profileDefaults={profileDefaults} />
}

/** Mounted only once the account has loaded, so the avatar and the forms can
 *  start from the loaded values. */
function Settings({ profile, setProfile, role, profileDefaults }: {
  profile:         AccountProfile | null
  setProfile:      (p: AccountProfile) => void
  role:            Role
  profileDefaults: ProfileValues
}) {
  const avatar = useAvatar(profile?.avatar ?? null)
  // Operators get the account-record view; learners get the profile view.
  // Instructors count as operators: they author material others consume.
  const isOperator  = role === "ADMIN" || role === "INSTRUCTOR"
  const fullName    = fullNameOf(profile)
  const displayName = fullName || profile?.email.split("@")[0] || "—"
  const initials    = initialsOf(profile)
  const shared      = { profile, setProfile, role, fullName, profileDefaults, avatar }

  return (
    <div className="w-full">

      {/* Page header */}
      <div className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div className="max-w-400 mx-auto">
          <span className="block text-[12px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF] mb-1.5">Account</span>
          <h1 className="text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-0.035em] font-extrabold text-[#171C35]">Settings</h1>
          <p className="text-[#69708A] text-[15px] mt-1.5 max-w-180">Your profile, contact details, security and preferences</p>
        </div>
      </div>

      <div className="px-4 sm:px-6 lg:px-8 pb-10 pt-5">
        <div className="max-w-400 mx-auto">
          <SettingsHero
            profile={profile} role={role} displayName={displayName}
            initials={initials} avatar={avatar}
          />

          {isOperator
            ? <OperatorSettings {...shared} />
            : <LearnerSettings {...shared} displayName={displayName} initials={initials} />}
        </div>
      </div>

      {/* The one file input behind every "Add / Replace photo" button. */}
      {avatar.input}
    </div>
  )
}
