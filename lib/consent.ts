/** The consent questions, worded exactly as the person sees them. The
 *  wording is saved with each answer, so changing a sentence here never
 *  rewrites what someone agreed to earlier. Client-safe. */
export const CONSENT_WORDING = {
  terms_privacy:      "I agree to the Terms and Conditions and the Privacy Policy.",
  age_18:             "I confirm that I am 18 or over.",
  marketing:          "Email me about new programs, workshops and offers. I can unsubscribe at any time.",
  entry_requirements: "I confirm that I meet the entry requirements for this program.",
} as const

export type ConsentKind = keyof typeof CONSENT_WORDING

export const CONSENT_LABEL: Record<ConsentKind, string> = {
  terms_privacy:      "Terms and Privacy Policy",
  age_18:             "18 or over",
  marketing:          "Marketing emails",
  entry_requirements: "Entry requirements",
}

/** The sign-up answers: the first two must be ticked, marketing is optional. */
export type SignupConsent = { acceptTerms: boolean; confirmAge: boolean; marketing: boolean }

/** Shown when a required box is left unticked; the forms and the API share it. */
export const CONSENT_REQUIRED = {
  acceptTerms: "Please agree to the Terms and Conditions and the Privacy Policy.",
  confirmAge:  "Please confirm that you are 18 or over.",
} as const
