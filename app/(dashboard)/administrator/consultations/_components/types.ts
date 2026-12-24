import type { ContactStatus } from "@prisma/client"

/** A proposal request as GET /api/admin/consultations returns it. */
export type Consultation = {
  id:           string
  fullName:     string
  organisation: string
  email:        string
  phone:        string | null
  serviceArea:  string
  timeline:     string
  budget:       string
  message:      string
  status:       ContactStatus
  createdAt:    string
}

export const replyHref = (c: Consultation) =>
  `mailto:${c.email}?subject=${encodeURIComponent(`Re: Your proposal request (${c.serviceArea})`)}`
