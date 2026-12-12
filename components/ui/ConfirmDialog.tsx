"use client"

/** Small "are you sure?" modal for destructive dashboard actions. */
export function ConfirmDialog({
  message, onConfirm, onCancel, confirmLabel = "Delete",
}: {
  message:       string
  onConfirm:     () => void
  onCancel:      () => void
  /** The red button's text, e.g. "Revoke" or "Withdraw". */
  confirmLabel?: string
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171C35]/40" role="dialog" aria-modal="true">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4">
        <p className="text-[14px] text-[#171C35] mb-5">{message}</p>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer">{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
