import { cn } from "@/lib/utils"
import { Icon } from "./icons"
import { certificateDownloadPath } from "@/lib/certificate-ref"

/** Shared look for rich text (lesson intros, overview, facilitator bios). */
export const proseCls =
  "text-[14px] text-[#171C35] leading-relaxed [&_ul]:list-disc [&_ul]:ml-5 [&_ol]:list-decimal [&_ol]:ml-5 [&_p]:mb-2.5 last:[&_p]:mb-0 [&_h2]:font-bold [&_h2]:text-[15px] [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h3]:font-bold [&_h3]:text-[14px] [&_h3]:mt-3 [&_h3]:mb-1 [&_a]:text-[#6655DF] [&_a]:underline"

/** Thin circular progress meter for the top bar. */
export function ProgressRing({ pct, done }: { pct: number; done: boolean }) {
  const r = 13
  const c = 2 * Math.PI * r
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" className="-rotate-90 shrink-0">
      <circle cx="16" cy="16" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3.5" />
      <circle
        cx="16" cy="16" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round"
        stroke={done ? "#34D399" : "#A99BFF"}
        strokeDasharray={c}
        strokeDashoffset={c - (c * pct) / 100}
        className="transition-[stroke-dashoffset] duration-500"
      />
    </svg>
  )
}

export function StatTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[12px] border border-[#DFE2ED] bg-white px-3.5 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#8A90A6]">{label}</p>
      <p className="text-[15px] font-extrabold text-[#171C35] mt-1 leading-tight">{value}</p>
    </div>
  )
}

/** "Download certificate" button. Each placement sizes it differently, so
 *  the caller passes its own spacing and type size. */
export function CertificateDownload({ verifyCode, className }: { verifyCode: string; className: string }) {
  return (
    <a
      href={certificateDownloadPath(verifyCode)}
      target="_blank" rel="noopener noreferrer"
      className={cn(className, "font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors no-underline")}
    >
      {Icon.download}
      Download certificate
    </a>
  )
}
