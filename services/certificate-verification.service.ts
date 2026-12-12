import { db } from "@/lib/db"
import { parseCertificateRef } from "@/lib/certificate-ref"
import { programmeDetailLine } from "@/lib/certificate-detail"
import { getCertificateByRef, publicName } from "@/services/certificate.service"
import { getWorkshopCertificateByNumber } from "@/services/workshop-certificate.service"

/** What the public verification page and API may show: never an email. */
export type VerifiedCertificate = {
  kind:          "programme" | "workshop"
  number:        string
  recipientName: string
  title:         string
  /** "8 weeks · 80 learning hours", "Workshop · Held online · 2 hours". */
  detailLine:    string
  facilitator:   string | null
  issuedAt:      Date
  expiresAt:     Date | null
  downloadPath:  string
}

const downloadPath = (number: string) => `/api/certificates/verify/${number}/download`

const NO_NAME = "Name not on record"

/** Finds a programme or workshop certificate from whatever was typed or
 *  linked. Null for anything that doesn't match — the caller shows the same
 *  message whatever the reason, so the page can't be used to probe. */
export async function findVerifiedCertificate(input: string): Promise<VerifiedCertificate | null> {
  const ref = parseCertificateRef(input)
  if (!ref) return null

  const programme = await getCertificateByRef(ref)
  if (programme) {
    const course = await db.course.findUnique({
      where:  { id: programme.courseId },
      select: { duration: true, curriculum: true },
    })
    const name = [programme.user.profile?.firstName, programme.user.profile?.lastName].filter(Boolean).join(" ")
    return {
      kind:          "programme",
      number:        programme.number,
      recipientName: name || NO_NAME,
      title:         programme.course.title,
      detailLine:    course ? programmeDetailLine(course.duration, course.curriculum) : "",
      facilitator:   programme.course.instructor ? publicName(programme.course.instructor) : null,
      issuedAt:      programme.issuedAt,
      expiresAt:     programme.expiresAt,
      downloadPath:  downloadPath(programme.number),
    }
  }

  if (ref.kind !== "number") return null
  const workshop = await getWorkshopCertificateByNumber(ref.value)
  if (!workshop) return null
  return {
    kind:          "workshop",
    number:        workshop.number,
    recipientName: workshop.recipientName || NO_NAME,
    title:         workshop.workshopTitle,
    detailLine:    workshop.detailLine,
    facilitator:   null,
    issuedAt:      workshop.issuedAt,
    expiresAt:     null,
    downloadPath:  downloadPath(workshop.number),
  }
}
