import { z } from "zod"

/** Types and rules for the personal-data tools (item 24). Client-safe. */

export type HeldRecord = { id: string; name: string; date: string; subject: string; kept?: boolean }

export type PersonalDataSummary = {
  email: string
  account: {
    id: string; role: string; status: string; createdAt: string
    name: string; firstName: string | null; lastName: string | null; phone: string | null
    /** Already anonymized by an earlier deletion. */
    erased: boolean
    counts: { enrollments: number; certificates: number; consents: number; payments: number; grades: number; submissions: number }
  } | null
  enquiries:     HeldRecord[]
  consultations: HeldRecord[]
  subscriber:    { status: string; date: string } | null
  workshops:     HeldRecord[]
  applications:  HeldRecord[]
}

export const personalDataEmailSchema = z.object({ email: z.string().trim().email("Enter a valid email.") })

const name = z.string().trim().min(1, "A name can't be empty.").max(100)
export const correctionSchema = personalDataEmailSchema.extend({
  firstName: name.optional(),
  lastName:  name.optional(),
  phone:     z.string().trim().max(40).optional(),
  newEmail:  z.string().trim().email("Enter a valid new email.").optional(),
})
export type PersonalDataCorrection = Omit<z.infer<typeof correctionSchema>, "email">

/** Deleting needs the email typed again, so a slip can't erase someone. */
export const eraseSchema = personalDataEmailSchema.extend({ confirmEmail: z.string().trim() })
  .refine(d => d.confirmEmail.toLowerCase() === d.email.toLowerCase(), { message: "Type the email exactly to confirm.", path: ["confirmEmail"] })

/** What deleting keeps, shown before the admin confirms. */
export const KEPT_ON_ERASE = [
  "Their name, only when transcripts or payments exist, so those records still say whose they are",
  "Grades, certificates and enrollment history (transcripts)",
  "Payments and refunds",
  "Consent records",
  "Paid or certified workshop seats",
]
export const REMOVED_ON_ERASE = [
  "Email address, password and sign-in sessions",
  "Phone, address, date of birth, photo and other profile details",
  "Enquiries, consultation requests and career applications (with CVs)",
  "Newsletter subscription and free workshop registrations",
  "Submitted work and uploaded files (the marks are kept)",
  "Notifications, study plans and lesson progress",
]
