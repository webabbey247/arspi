import { useForm, Controller, type Resolver } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import * as yup from "yup"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import type { AccountProfile } from "@/services/profile.service"
import { patchProfile } from "./patchProfile"
import { Section, inputCls, labelCls, primaryBtnCls } from "./settings-ui"

type ConfigValues = {
  language:   string
  timezone:   string
  emailOptIn: boolean
}

const configSchema: yup.ObjectSchema<ConfigValues> = yup.object({
  language:   yup.string().trim().default(""),
  timezone:   yup.string().trim().default(""),
  emailOptIn: yup.boolean().default(false),
})

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "fr", label: "French" },
  { value: "es", label: "Spanish" },
  { value: "pt", label: "Portuguese" },
  { value: "ar", label: "Arabic" },
]

const TIMEZONE_OPTIONS: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf(key: string): string[] })
      .supportedValuesOf("timeZone")
  } catch {
    return []
  }
})()

/** Language, timezone and the email opt-in. */
export function PreferencesForm({ profile, setProfile }: {
  profile:    AccountProfile | null
  setProfile: (p: AccountProfile) => void
}) {
  const form = useForm<ConfigValues>({
    resolver:      yupResolver(configSchema) as Resolver<ConfigValues>,
    defaultValues: {
      language:   profile?.language ?? "",
      timezone:   profile?.timezone ?? "",
      emailOptIn: profile?.emailOptIn ?? false,
    },
  })

  async function onSave(data: ConfigValues) {
    const updated = await patchProfile({
      language:   data.language || null,
      timezone:   data.timezone || null,
      emailOptIn: data.emailOptIn,
    }, "Could not save configuration.")
    if (!updated) return
    setProfile(updated)
    toast.success("Configuration saved.")
  }

  return (
    <Section
      id="settings-preferences"
      eyebrow="Preferences"
      title="How the app behaves"
      note="Language, timezone and what we are allowed to email you about."
      icon={<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9z"/></svg>}
    >
      <form onSubmit={form.handleSubmit(onSave)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Language</label>
            <select {...form.register("language")} className={inputCls}>
              <option value="">Select language…</option>
              {LANGUAGE_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Timezone</label>
            <select {...form.register("timezone")} className={inputCls}>
              <option value="">Auto-detect from device</option>
              {TIMEZONE_OPTIONS.map(tz => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F0EFFA]">
          <div className="min-w-0">
            <p className="font-semibold text-[13px] text-[#171C35]">Email notifications</p>
            <p className="text-[12px] text-[#8A90A6] mt-0.5">Receive product updates, course announcements and research highlights.</p>
          </div>
          <Controller
            name="emailOptIn"
            control={form.control}
            render={({ field }) => (
              <button
                type="button"
                role="switch"
                aria-checked={field.value}
                onClick={() => field.onChange(!field.value)}
                className={cn(
                  "relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 disabled:opacity-50",
                  field.value ? "bg-[#6655DF]" : "bg-[#DFE2ED]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all",
                    field.value ? "left-5" : "left-0.5",
                  )}
                />
              </button>
            )}
          />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={form.formState.isSubmitting} className={primaryBtnCls}>
            {form.formState.isSubmitting ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Section>
  )
}
