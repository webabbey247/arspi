"use client"

/** The frame for admin dialogs: title, body and two buttons. */
export default function DialogShell({ title, children, onCancel, onConfirm, confirmLabel, busy, danger }: {
  title: string
  children: React.ReactNode
  onCancel: () => void
  onConfirm: () => void
  confirmLabel: string
  busy?: boolean
  danger?: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171C35]/40 px-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
        <h2 className="text-[16px] font-extrabold text-[#171C35] mb-3">{title}</h2>
        <div className="space-y-3 text-[13px] text-[#171C35]">{children}</div>
        <div className="flex gap-2 justify-end mt-5">
          <button type="button" onClick={onCancel} disabled={busy} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer disabled:opacity-50">Cancel</button>
          <button
            type="button" onClick={onConfirm} disabled={busy}
            className={`px-4 py-2 rounded-[10px] text-[13px] font-semibold text-white cursor-pointer disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-[#6655DF] hover:bg-[#2C2368]"}`}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
