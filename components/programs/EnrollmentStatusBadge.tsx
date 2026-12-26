import { cn } from "@/lib/utils"
import { ENROLLMENT_STATUS_LABEL, ENROLLMENT_STATUS_TONE, type EnrollmentStatus } from "@/lib/enrollment-status"

/** An enrollment's status as a colored pill. */
export default function EnrollmentStatusBadge({ status, className }: { status: EnrollmentStatus; className?: string }) {
  return (
    <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap", ENROLLMENT_STATUS_TONE[status], className)}>
      {ENROLLMENT_STATUS_LABEL[status]}
    </span>
  )
}
