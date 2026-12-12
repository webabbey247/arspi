import { Controller } from "react-hook-form"
import { PhoneCodeSelect } from "@/components/ui/PhoneCodeSelect"
import { DatePicker, toISODate } from "@/components/ui/DatePicker"
import type { AccountProfile } from "@/services/profile.service"
import { AvatarUploader, type AvatarApi } from "./AvatarUploader"
import { useProfileForm, type ProfileValues } from "./useProfileForm"
import { PencilIcon, Section, inputCls, labelCls, primaryBtnCls } from "./settings-ui"

/** The learner's editable profile: photo, name (read-only), phone, birth
 *  date, job, organisation, country and bio. */
export function ProfileForm({ profile, setProfile, profileDefaults, avatar, initials }: {
  profile:         AccountProfile | null
  setProfile:      (p: AccountProfile) => void
  profileDefaults: ProfileValues
  avatar:          AvatarApi
  initials:        string | undefined
}) {
  const { form, onSubmit } = useProfileForm(profileDefaults, setProfile)
  const { errors, isSubmitting } = form.formState

  return (
    <Section
      eyebrow="Your details"
      title="Edit your profile"
      note="Your photo, name and bio. Everything here is optional except the name."
      icon={<PencilIcon size={15} />}
    >
      <AvatarUploader avatar={avatar} initials={initials} />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>First name</label>
            <input {...form.register("firstName")} className={inputCls} placeholder="Jane" readOnly />
            {errors.firstName && (
              <p className="text-[11px] text-red-500 mt-1">{errors.firstName.message}</p>
            )}
          </div>
          <div>
            <label className={labelCls}>Last name</label>
            <input {...form.register("lastName")} className={inputCls} placeholder="Doe" readOnly />
            {errors.lastName && (
              <p className="text-[11px] text-red-500 mt-1">{errors.lastName.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Phone</label>
            <div className="flex">
              <Controller
                control={form.control}
                name="phoneCountryCode"
                render={({ field }) => (
                  <PhoneCodeSelect
                    value={field.value || "+234"}
                    onChange={field.onChange}
                  />
                )}
              />
              <input
                {...form.register("phone")}
                className={`${inputCls} rounded-l-none min-w-0`}
                placeholder="800 000 0000"
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Email</label>
            <input value={profile?.email ?? ""} readOnly className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Date of birth</label>
            <Controller
              control={form.control}
              name="dateOfBirth"
              render={({ field }) => (
                <DatePicker
                  label="Date of birth"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="Select your date of birth"
                  /* Nobody signing up here was born before 1920, and
                     a birth date cannot be in the future. */
                  fromYear={1920}
                  toYear={new Date().getFullYear()}
                  max={toISODate(new Date())}
                />
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Job title</label>
            <input {...form.register("jobTitle")} className={inputCls} placeholder="Senior Researcher" />
          </div>
          <div>
            <label className={labelCls}>Organisation</label>
            <input {...form.register("organisation")} className={inputCls} placeholder="ARPS Institute" />
          </div>
          <div>
            <label className={labelCls}>Country</label>
            <input {...form.register("country")} className={inputCls} placeholder="Nigeria" />
          </div>
        </div>

        <div>
          <label className={labelCls}>Bio</label>
          <textarea
            {...form.register("bio")}
            className={`${inputCls} min-h-24 resize-y`}
            placeholder="A short introduction about yourself"
          />
          {errors.bio && (
            <p className="text-[11px] text-red-500 mt-1">{errors.bio.message}</p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={isSubmitting} className={primaryBtnCls}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Section>
  )
}
