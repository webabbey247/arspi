import { useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import * as yup from "yup"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { newPasswordField } from "@/lib/validators/password"
import { inputCls, labelCls } from "./settings-ui"

type PasswordValues = {
  currentPassword: string
  newPassword:     string
  confirmPassword: string
}

const passwordSchema: yup.ObjectSchema<PasswordValues> = yup.object({
  currentPassword: yup.string().required("Current password is required"),
  newPassword: newPasswordField("New password is required"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("newPassword")], "Passwords do not match")
    .required("Please confirm the new password"),
})

/** Password input with a reveal toggle.
 *
 *  `type` is swapped rather than the value being mirrored into a text input,
 *  so the field keeps its autocomplete behaviour and the browser's password
 *  manager still recognises it. The button is excluded from the tab order:
 *  it is a convenience, and stopping between every password field to skip it
 *  would be worse than not having it. */
function PasswordInput({
  label, error, ...field
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}) {
  const [shown, setShown] = useState(false)
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="relative">
        <input
          {...field}
          type={shown ? "text" : "password"}
          className={cn(inputCls, "pr-10")}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShown(v => !v)}
          aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-[7px] text-[#8A90A6] hover:text-[#171C35] hover:bg-[#F5F6FB] cursor-pointer transition-colors"
        >
          {shown ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          )}
        </button>
      </div>
      {error && <p className="text-[11px] text-red-500 mt-1">{error}</p>}
    </div>
  )
}

/** Current + new + confirm password. On success the fields are cleared and
 *  `onChanged` runs (the operator modal uses it to close itself). */
export function ChangePasswordForm({ onChanged }: { onChanged?: () => void }) {
  const form = useForm<PasswordValues>({
    resolver: yupResolver(passwordSchema) as Resolver<PasswordValues>,
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(data: PasswordValues) {
    const resp = await fetch("/api/account/password", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ currentPassword: data.currentPassword, newPassword: data.newPassword }),
    })
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}))
      toast.error(err.error ?? "Could not change password.")
      return
    }
    form.reset({ currentPassword: "", newPassword: "", confirmPassword: "" })
    onChanged?.()
    toast.success("Password updated.")
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">

      <PasswordInput
        label="Current password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...form.register("currentPassword")}
      />

      <div className="grid grid-cols-1 gap-3">
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...form.register("newPassword")}
        />
        <PasswordInput
          label="Confirm new password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...form.register("confirmPassword")}
        />
      </div>

      <div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full px-4 py-2.5 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer transition-colors"
        >
          {isSubmitting ? "Updating…" : "Update password"}
        </button>
      </div>
    </form>
  )
}

/** The operator's change-password dialog, opened from the Profile card.
 *  Unmounting on close discards whatever was typed. */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-[#171C35]/45 p-4"
      role="dialog" aria-modal="true" aria-labelledby="pwd-title"
      onKeyDown={e => { if (e.key === "Escape") onClose() }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-[18px] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 bg-[linear-gradient(135deg,#241C61,#6756DF)] px-5 py-4">
          <div>
            <h2 id="pwd-title" className="text-[16px] font-extrabold text-white">Change password</h2>
            <p className="mt-0.5 text-[12px] text-white/75">Use a long passphrase you don&apos;t use anywhere else.</p>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div className="px-5 py-5">
          <ChangePasswordForm onChanged={onClose} />
          <p className="mt-4 border-t border-dashed border-[#DFE2ED] pt-4 text-[12.5px] text-[#8A90A6]">
            Changing it does not end your other sessions — use the Sessions card for that.
          </p>
        </div>
      </div>
    </div>
  )
}
