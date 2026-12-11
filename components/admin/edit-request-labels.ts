import type { PillTone } from "@/components/admin/AdminKit"

export type RevisionRowStatus = "DRAFT" | "SUBMITTED" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED" | "WITHDRAWN"
export type RevisionRowKind = "MINOR" | "MAJOR" | "FULL"

export const STATUS_PILL: Record<RevisionRowStatus, { tone: PillTone; label: string }> = {
  DRAFT:             { tone: "sky",     label: "Being edited" },
  SUBMITTED:         { tone: "brand",   label: "Awaiting review" },
  CHANGES_REQUESTED: { tone: "amber",   label: "Changes requested" },
  APPROVED:          { tone: "emerald", label: "Approved" },
  REJECTED:          { tone: "rose",    label: "Rejected" },
  WITHDRAWN:         { tone: "slate",   label: "Withdrawn" },
}
export const KIND_TEXT: Record<RevisionRowKind, string> = { MINOR: "Minor edit", MAJOR: "Major edit", FULL: "Major edit" }

