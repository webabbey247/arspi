import Image from "next/image"
import { personName } from "@/lib/person"
import { sanitizeHtml } from "@/lib/sanitize"
import { cn } from "@/lib/utils"
import { proseCls } from "./ui"
import type { Facilitator, ProgramDetail } from "./types"

export function asFacilitators(value: unknown): Facilitator[] {
  return Array.isArray(value) ? (value as Facilitator[]).filter(f => f && typeof f === "object" && f.name) : []
}

function instructorName(program: ProgramDetail): string {
  return program.instructor ? personName(program.instructor) : "ARPS Institute"
}

/** The Instructors tab: the programme lead, then each facilitator. */
export default function InstructorsPanel({ program, facilitators }: { program: ProgramDetail; facilitators: Facilitator[] }) {
  return (
    <div className="space-y-5">
      <div className="rounded-[14px] border border-[#DFE2ED] bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#8A90A6]">Programme lead</p>
        <p className="text-[15px] font-extrabold text-[#171C35] mt-1">{instructorName(program)}</p>
        {program.instructor && <p className="text-[12.5px] text-[#69708A] mt-0.5">{program.instructor.email}</p>}
      </div>

      {facilitators.map((f, i) => (
        <div key={i} className="rounded-[14px] border border-[#DFE2ED] bg-white p-4 flex flex-col sm:flex-row gap-4">
          <div className="relative w-16 h-16 rounded-full overflow-hidden bg-[#EEECFF] shrink-0">
            {f.imageUrl ? (
              <Image src={f.imageUrl} alt={f.name ?? "Facilitator"} fill className="object-cover" />
            ) : (
              <span className="w-full h-full flex items-center justify-center text-[18px] font-extrabold text-[#6655DF]">
                {(f.name ?? "?").charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-extrabold text-[#171C35]">{f.name}</p>
            {f.title && <p className="text-[12.5px] text-[#6655DF] font-semibold mt-0.5">{f.title}</p>}
            {f.credentials && <p className="text-[11.5px] text-[#8A90A6] mt-0.5">{f.credentials}</p>}
            {f.bio && (
              <div className={cn(proseCls, "mt-2 text-[13px]")} dangerouslySetInnerHTML={{ __html: sanitizeHtml(f.bio) }} />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
