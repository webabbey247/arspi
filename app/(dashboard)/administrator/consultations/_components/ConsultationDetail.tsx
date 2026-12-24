import { fmtDate } from "@/lib/format"
import { replyHref, type Consultation } from "./types"

/** The whole request; the table only shows a summary of it. */
export default function ConsultationDetail({ request, onClose }: { request: Consultation; onClose: () => void }) {
  const facts: [string, string][] = [
    ["Organisation", request.organisation],
    ["Phone",        request.phone ?? "—"],
    ["Service area", request.serviceArea],
    ["Timeline",     request.timeline],
    ["Budget",       request.budget],
    ["Received",     fmtDate(request.createdAt)],
  ]
  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-[#171C35]/40 px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="consultation-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-[#DFE2ED] px-5 py-4">
          <div className="min-w-0">
            <h2 id="consultation-title" className="text-[15px] font-extrabold text-[#171C35]">{request.fullName}</h2>
            <p className="mt-0.5 truncate text-[12.5px] text-[#69708A]">{request.email}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#69708A] hover:bg-[#F5F6FB] cursor-pointer">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div className="px-5 py-4 max-h-[70vh] overflow-y-auto">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">{label}</dt>
                <dd className="text-[#171C35] font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[10px] uppercase tracking-wide text-[#8A90A6] font-semibold">About the project</p>
          {/* Plain text from a public form: shown as text, never as markup. */}
          <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#171C35]">{request.message}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#DFE2ED] px-5 py-3">
          <a href={replyHref(request)} className="px-4 py-2 rounded-[10px] text-[13px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] transition-colors">Reply by email</a>
        </div>
      </div>
    </div>
  )
}
