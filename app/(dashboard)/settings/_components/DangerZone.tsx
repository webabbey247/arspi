import { useState } from "react"
import { toast } from "sonner"
import { logout } from "@/lib/auth-client"

/** Sign out and delete account, with its own confirm modal. The modal is not
 *  the shared ConfirmDialog: it has a red header with a second line of copy,
 *  closes on a backdrop click and sits above everything at z-200. */
export function DangerZone() {
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleDeleteAccount() {
    const resp = await fetch("/api/account/delete", { method: "POST" })
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}))
      toast.error(err.error ?? "Could not delete account.")
      setConfirmDelete(false)
      return
    }
    window.location.assign("/login")
  }

  return (
    <section className="mt-5 rounded-[16px] border border-red-200 bg-white overflow-hidden">
      <header className="px-4 sm:px-5 py-4 border-b border-red-100 bg-red-50/60">
        <h2 className="font-heading text-[14px] font-semibold text-red-700">Danger zone</h2>
        <p className="text-[12px] text-red-500/80 mt-0.5">Sensitive actions that affect access to your account.</p>
      </header>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#F0EFFA]">
          <div className="min-w-0">
            <p className="font-semibold text-[13px] text-[#171C35]">Sign out</p>
            <p className="text-[12px] text-[#8A90A6] mt-0.5">End the current session and return to the login page.</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="self-start sm:self-auto px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:border-[#6655DF] hover:text-[#6655DF] cursor-pointer transition-colors"
          >
            Sign out
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-[13px] text-[#171C35]">Delete account</p>
            <p className="text-[12px] text-[#8A90A6] mt-0.5">Disables your account immediately. Contact support to restore access.</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="self-start sm:self-auto px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer transition-colors"
          >
            Delete account
          </button>
        </div>
      </div>

      {/* Fixed-position, so it escapes the section's box; nothing above it
          creates a containing block or a stacking context. */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-200 flex items-center justify-center bg-[#171C35]/50 backdrop-blur-[2px] px-4"
          onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(false) }}
        >
          <div className="bg-white rounded-2xl w-full max-w-sm mx-4 shadow-2xl overflow-hidden">
            <div className="bg-red-600 p-5">
              <div className="font-heading text-[1.125rem] font-medium text-white">Delete your account?</div>
              <div className="font-body text-[12px] text-white/85 mt-0.5">
                You will be signed out and your account will be disabled. You can contact support to restore access.
              </div>
            </div>
            <div className="px-5 py-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full px-4 py-2.5 rounded-[10px] text-[13px] font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                Yes, delete my account
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="w-full px-4 py-2 text-[13px] font-medium text-[#69708A] hover:text-[#171C35] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
