import { z } from "zod"
import { newPasswordSchema } from "@/lib/validators/password"
import { CONSENT_REQUIRED } from "@/lib/consent"

/** The sign-up tick boxes: terms and age must be ticked, marketing is optional. */
export const signupConsentSchema = z.object({
  acceptTerms: z.literal(true, { error: CONSENT_REQUIRED.acceptTerms }),
  confirmAge:  z.literal(true, { error: CONSENT_REQUIRED.confirmAge }),
  marketing:   z.boolean().default(false),
})

export const basicInfoSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .check(z.email("Invalid email address"))
    .toLowerCase(),
  password: newPasswordSchema,
}).extend(signupConsentSchema.shape)

export const profileInfoSchema = z.object({
  userId:       z.string(),
  firstName:    z.string({ error: "First name is required" }).min(2, "Min 2 characters").max(50),
  lastName:     z.string({ error: "Last name is required" }).min(2, "Min 2 characters").max(50),
  country:      z.string().optional(),
  jobTitle:     z.string().optional(),
  organisation: z.string().optional(),
  roleType:     z.string().optional(),
  /** Only for accounts that haven't answered yet (social sign-in); checked
   *  against signupConsentSchema by the route. */
  consent:      z.unknown().optional(),
})

export const learningInterestsSchema = z.object({
  userId:         z.string(),
  interests:      z.array(z.string()),
  referralSource: z.string().optional(),
})

export type BasicInfoInput        = z.infer<typeof basicInfoSchema>
export type ProfileInfoInput      = z.infer<typeof profileInfoSchema>
export type LearningInterestsInput = z.infer<typeof learningInterestsSchema>
