"use client"

import Link from "next/link"
import * as yup from "yup"
import type { FieldErrors, UseFormRegister } from "react-hook-form"
import { CONSENT_REQUIRED, CONSENT_WORDING, type SignupConsent } from "@/lib/consent"
import { policyHref } from "@/lib/policies"

/** The yup rules for the three boxes, to spread into a form's schema. */
export const signupConsentYup = {
  acceptTerms: yup.boolean().oneOf([true], CONSENT_REQUIRED.acceptTerms).required(CONSENT_REQUIRED.acceptTerms),
  confirmAge:  yup.boolean().oneOf([true], CONSENT_REQUIRED.confirmAge).required(CONSENT_REQUIRED.confirmAge),
  marketing:   yup.boolean().default(false),
}

const box = "mt-0.5 h-4 w-4 shrink-0 accent-[#6655DF] cursor-pointer"
const row = "flex items-start gap-2.5 text-[13.5px] leading-[1.5] text-[#171C35] cursor-pointer"
const link = "text-[#6655DF] font-bold hover:text-[#2C2368]"

/** Terms and Privacy (required), 18 or over (required), marketing (optional).
 *  All start unticked. Used by sign-up step 1, and by step 2 for accounts
 *  created through social sign-in. */
export default function SignupConsentFields({ register, errors }: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>
  errors:   FieldErrors<SignupConsent>
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="sr-only">Agreements</legend>
      <label className={row}>
        <input type="checkbox" {...register("acceptTerms")} className={box} aria-invalid={!!errors.acceptTerms} />
        <span>
          I agree to the <Link href={policyHref("terms")} target="_blank" className={link}>Terms and Conditions</Link> and
          the <Link href={policyHref("privacy")} target="_blank" className={link}>Privacy Policy</Link>.
        </span>
      </label>
      {errors.acceptTerms && <span className="text-[12px] font-bold text-red-600 -mt-1 ml-6.5">{errors.acceptTerms.message}</span>}

      <label className={row}>
        <input type="checkbox" {...register("confirmAge")} className={box} aria-invalid={!!errors.confirmAge} />
        <span>{CONSENT_WORDING.age_18}</span>
      </label>
      {errors.confirmAge && <span className="text-[12px] font-bold text-red-600 -mt-1 ml-6.5">{errors.confirmAge.message}</span>}

      <label className={row}>
        <input type="checkbox" {...register("marketing")} className={box} />
        <span className="text-[#69708A]">{CONSENT_WORDING.marketing} (optional)</span>
      </label>
    </fieldset>
  )
}
