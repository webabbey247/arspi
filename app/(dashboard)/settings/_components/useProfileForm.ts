import { useForm, type Resolver } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import * as yup from "yup"
import { toast } from "sonner"
import { COUNTRIES } from "@/lib/countries"
import type { AccountProfile } from "@/services/profile.service"
import { patchProfile } from "./patchProfile"

export type ProfileValues = {
  firstName:        string
  lastName:         string
  phoneCountryCode: string
  phone:            string
  country:          string
  jobTitle:         string
  organisation:     string
  bio:              string
  dateOfBirth:      string
}

const profileSchema: yup.ObjectSchema<ProfileValues> = yup.object({
  firstName:        yup.string().trim().min(2, "Min 2 characters").max(50).required("First name is required"),
  lastName:         yup.string().trim().min(2, "Min 2 characters").max(50).required("Last name is required"),
  phoneCountryCode: yup.string().trim().default("+234"),
  phone:            yup.string().trim().max(50).default(""),
  country:          yup.string().trim().max(100).default(""),
  jobTitle:         yup.string().trim().max(100).default(""),
  organisation:     yup.string().trim().max(150).default(""),
  bio:              yup.string().trim().max(500, "Max 500 characters").default(""),
  dateOfBirth:      yup.string().trim().default(""),
})

export const EMPTY_PROFILE_VALUES: ProfileValues = {
  firstName: "", lastName: "", phoneCountryCode: "+234", phone: "",
  country: "", jobTitle: "", organisation: "", bio: "", dateOfBirth: "",
}

/** Dial codes longest-first, so "+1268" is matched before "+1". Built once:
 *  the list is static and this runs on every profile load. */
const DIAL_CODES_LONGEST_FIRST = Array.from(new Set(COUNTRIES.map(c => c.dialCode)))
  .sort((a, b) => b.length - a.length)

export function splitPhone(phone: string | null | undefined): { code: string; number: string } {
  const trimmed = (phone ?? "").trim()
  if (!trimmed) return { code: "+234", number: "" }
  for (const code of DIAL_CODES_LONGEST_FIRST) {
    if (trimmed.startsWith(code)) {
      return { code, number: trimmed.slice(code.length).trim() }
    }
  }
  return { code: "+234", number: trimmed }
}

function combinePhone(code: string, number: string): string {
  const cleaned = number.trim()
  if (!cleaned) return ""
  return `${code} ${cleaned}`
}

/** The name/profile form. Operators see only the name fields of it, learners
 *  all of it; either way the whole record is validated and saved. */
export function useProfileForm(defaultValues: ProfileValues, onSaved: (p: AccountProfile) => void) {
  const form = useForm<ProfileValues>({
    resolver: yupResolver(profileSchema) as Resolver<ProfileValues>,
    defaultValues,
  })

  async function onSave(data: ProfileValues) {
    const updated = await patchProfile({
      firstName:    data.firstName,
      lastName:     data.lastName,
      phone:        combinePhone(data.phoneCountryCode, data.phone) || null,
      country:      data.country      || null,
      jobTitle:     data.jobTitle     || null,
      organisation: data.organisation || null,
      bio:          data.bio          || null,
      dateOfBirth:  data.dateOfBirth  || null,
    }, "Could not save profile.")
    if (!updated) return
    onSaved(updated)
    toast.success("Profile saved.")
  }

  return { form, onSubmit: form.handleSubmit(onSave) }
}
