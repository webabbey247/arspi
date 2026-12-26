import { useState } from "react"
import type { AccountProfile } from "@/services/profile.service"
import type { AvatarApi } from "./AvatarUploader"
import { ChangePasswordModal } from "./ChangePasswordForm"
import { SessionsCard } from "./SessionsCard"
import { SiteContactCard } from "./SiteContactCard"
import { PoliciesCard } from "./PoliciesCard"
import { EnrollmentRulesCard } from "./EnrollmentRulesCard"
import { useProfileForm, type ProfileValues } from "./useProfileForm"
import { Fact, OpsCard, PencilIcon, ROLE_LABELS, fmtDay, inputCls, labelCls, primaryBtnCls, type Role } from "./settings-ui"

const outlineBtnCls =
  "flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-[#DFE2ED] bg-white px-3.5 text-[13px] font-bold text-[#171C35] hover:border-[#6655DF] hover:text-[#6655DF] cursor-pointer transition-colors"

/** Operators (admins and instructors) get the account record, not a profile
 *  to fill in: what this account is, and how it is secured. */
export function OperatorSettings({ profile, setProfile, role, fullName, profileDefaults, avatar }: {
  profile:         AccountProfile | null
  setProfile:      (p: AccountProfile) => void
  role:            Role
  fullName:        string
  profileDefaults: ProfileValues
  avatar:          AvatarApi
}) {
  const [editingName,  setEditingName]  = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const { form, onSubmit } = useProfileForm(profileDefaults, setProfile)
  const { errors, isSubmitting } = form.formState

  return (
    <>
      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">

        <OpsCard
          title="Profile"
          note="How you appear to other operators and on anything you author."
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#DFE2ED] bg-[#FAFAFF] px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#8A90A6]">Name</p>
              <p className="mt-1 text-[16px] font-extrabold text-[#171C35] break-words">
                {fullName || "–"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setEditingName(v => !v)} className={outlineBtnCls}>
                <PencilIcon size={13} strokeWidth="2.2" />
                {editingName ? "Close" : "Edit name"}
              </button>
              <button type="button" onClick={() => setPasswordOpen(true)} className={outlineBtnCls}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                Change password
              </button>
            </div>
          </div>

          {editingName && (
            <form onSubmit={onSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>First name</label>
                  <input {...form.register("firstName")} className={inputCls} />
                  {errors.firstName && (
                    <p className="text-[11px] text-red-500 mt-1">{errors.firstName.message}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Last name</label>
                  <input {...form.register("lastName")} className={inputCls} />
                  {errors.lastName && (
                    <p className="text-[11px] text-red-500 mt-1">{errors.lastName.message}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="submit" disabled={isSubmitting} className={primaryBtnCls}>
                  {isSubmitting ? "Saving…" : "Save name"}
                </button>
                <button
                  type="button"
                  onClick={avatar.pick}
                  disabled={avatar.uploading}
                  className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {avatar.uploading ? "Uploading…" : avatar.avatar ? "Replace photo" : "Add photo"}
                </button>
              </div>
            </form>
          )}

          <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-3">
            <Fact valueCls="text-[14.5px]" label="Email" value={profile?.email ?? "–"} />
            <Fact valueCls="text-[14.5px]" label="Role" value={ROLE_LABELS[role]} />
            <Fact valueCls="text-[14.5px]" label="Joined" value={fmtDay(profile?.createdAt)} />
            <Fact
              valueCls="text-[14.5px]"
              label="Sign-in method"
              value={
                profile?.providers?.length
                  ? profile.providers.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(", ")
                  : "Password"
              }
            />
            <Fact
              valueCls="text-[14.5px]"
              label="Email verified"
              value={profile?.emailVerified
                ? <span className="text-emerald-700">Yes</span>
                : <span className="text-amber-700">Not verified</span>}
            />
            <Fact
              valueCls="text-[14.5px]"
              label="Account status"
              value={profile?.status
                ? profile.status.charAt(0) + profile.status.slice(1).toLowerCase()
                : "–"}
            />
          </dl>

          <div className="mt-5 border-t border-dashed border-[#DFE2ED] pt-4">
            <p className="text-[12.5px] leading-relaxed text-[#8A90A6]">
              Your email is your sign-in and can&apos;t be changed here. Roles are set by an administrator
              under Staff &amp; Roles.
            </p>
          </div>
        </OpsCard>

        <div className="min-w-0 space-y-5">
          {role === "ADMIN" && <SiteContactCard />}
          {role === "ADMIN" && <PoliciesCard />}
          {role === "ADMIN" && <EnrollmentRulesCard />}
          <SessionsCard />
        </div>
      </div>

      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
    </>
  )
}
