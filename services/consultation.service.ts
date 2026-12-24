import { db } from "@/lib/db"
import type { ContactStatus } from "@prisma/client"
import type { ConsultationInput } from "@/lib/validators/consulting"
import { notifySafely } from "@/services/notification.service"
import { notifyNewConsultation } from "@/services/notification-events.service"

export type ConsultationRow = {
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
  createdAt:    Date
}

export async function saveConsultationRequest(input: ConsultationInput): Promise<{ id: string }> {
  const row = await db.consultationRequest.create({
    data:   { ...input, phone: input.phone || null },
    select: { id: true },
  })
  notifySafely(() => notifyNewConsultation(input))
  return row
}

/** Newest first. Searching and filtering happen in the admin page. */
export async function getConsultationRequests(): Promise<ConsultationRow[]> {
  return db.consultationRequest.findMany({ orderBy: { createdAt: "desc" } })
}
