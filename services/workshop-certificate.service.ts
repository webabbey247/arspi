import { db } from "@/lib/db"
import { workshopDetailLine } from "@/lib/certificate-detail"
import { notifyWorkshopCertificates } from "@/services/notification-events.service"

/** Certificates of participation for workshops, seminars and webinars.
 *  Marking a confirmed registrant as attended issues one; unmarking
 *  withdraws it. */

export async function getWorkshopCertificateByNumber(number: string) {
  return db.workshopCertificate.findUnique({ where: { number } })
}

type AttendanceResult =
  | { ok: true; changed: number; issued: number; withdrawn: number }
  | { ok: false; status: number; error: string }

export async function setAttendance(input: {
  workshopId:      string
  registrationIds: string[]
  attended:        boolean
  markedById:      string
}): Promise<AttendanceResult> {
  const workshop = await db.workshop.findUnique({
    where:  { id: input.workshopId },
    select: { title: true, date: true, category: true, medium: true, venueCity: true, startTime: true, endTime: true },
  })
  if (!workshop) return { ok: false, status: 404, error: "Workshop not found." }
  // The date is stored as midnight on the day, so the day itself counts.
  if (input.attended && workshop.date && workshop.date.getTime() > Date.now()) {
    return { ok: false, status: 409, error: "Attendance can be marked once the workshop has taken place." }
  }

  // Only confirmed registrations can attend; anything else in the list is ignored.
  const regs = await db.workshopRegistration.findMany({
    where:  { id: { in: input.registrationIds }, workshopId: input.workshopId, status: "CONFIRMED" },
    select: { id: true, firstName: true, lastName: true, email: true, attendedAt: true, certificate: { select: { id: true } } },
  })

  if (!input.attended) {
    const ids = regs.filter(r => r.attendedAt).map(r => r.id)
    const [, withdrawn] = await db.$transaction([
      db.workshopRegistration.updateMany({ where: { id: { in: ids } }, data: { attendedAt: null, attendanceMarkedById: null } }),
      db.workshopCertificate.deleteMany({ where: { registrationId: { in: ids } } }),
    ])
    return { ok: true, changed: ids.length, issued: 0, withdrawn: withdrawn.count }
  }

  const newlyAttended = regs.filter(r => !r.attendedAt).map(r => r.id)
  const needCert      = regs.filter(r => !r.certificate)
  const detailLine    = workshopDetailLine(workshop)

  const [, issued] = await db.$transaction([
    db.workshopRegistration.updateMany({
      where: { id: { in: newlyAttended } },
      data:  { attendedAt: new Date(), attendanceMarkedById: input.markedById },
    }),
    db.workshopCertificate.createManyAndReturn({
      data: needCert.map(r => ({
        registrationId: r.id,
        workshopId:     input.workshopId,
        recipientName:  `${r.firstName} ${r.lastName}`.trim(),
        email:          r.email,
        workshopTitle:  workshop.title,
        detailLine,
      })),
      select: { number: true, recipientName: true, email: true, workshopTitle: true },
    }),
  ])

  // Email is a courtesy: a failed send never undoes the certificate.
  await notifyWorkshopCertificates(issued)
  return { ok: true, changed: newlyAttended.length, issued: issued.length, withdrawn: 0 }
}
