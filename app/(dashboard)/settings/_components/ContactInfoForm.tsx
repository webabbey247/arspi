import { useForm, type Resolver } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import * as yup from "yup"
import { toast } from "sonner"
import type { AccountProfile } from "@/services/profile.service"
import { patchProfile } from "./patchProfile"
import { PinIcon, Section, inputCls, labelCls, primaryBtnCls } from "./settings-ui"

type ContactInfoValues = {
  addressLine1: string
  addressLine2: string
  city:         string
  state:        string
  postalCode:   string
}

const contactInfoSchema: yup.ObjectSchema<ContactInfoValues> = yup.object({
  addressLine1: yup.string().trim().max(150).default(""),
  addressLine2: yup.string().trim().max(150).default(""),
  city:         yup.string().trim().max(80).default(""),
  state:        yup.string().trim().max(80).default(""),
  postalCode:   yup.string().trim().max(20).default(""),
})

const FIELDS: { name: keyof ContactInfoValues; label: string; placeholder: string }[] = [
  { name: "city",       label: "City",             placeholder: "Lagos" },
  { name: "state",      label: "State / Province", placeholder: "Lagos State" },
  { name: "postalCode", label: "Postal code",      placeholder: "100001" },
]

/** The learner's postal address. */
export function ContactInfoForm({ profile, setProfile }: {
  profile:    AccountProfile | null
  setProfile: (p: AccountProfile) => void
}) {
  const form = useForm<ContactInfoValues>({
    resolver:      yupResolver(contactInfoSchema) as Resolver<ContactInfoValues>,
    defaultValues: {
      addressLine1: profile?.addressLine1 ?? "",
      addressLine2: profile?.addressLine2 ?? "",
      city:         profile?.city         ?? "",
      state:        profile?.state        ?? "",
      postalCode:   profile?.postalCode   ?? "",
    },
  })

  async function onSave(data: ContactInfoValues) {
    const updated = await patchProfile({
      addressLine1: data.addressLine1 || null,
      addressLine2: data.addressLine2 || null,
      city:         data.city         || null,
      state:        data.state        || null,
      postalCode:   data.postalCode   || null,
    }, "Could not save contact information.")
    if (!updated) return
    setProfile(updated)
    toast.success("Contact information saved.")
  }

  return (
    <Section
      id="settings-contact"
      eyebrow="Contact"
      title="Your postal address"
      note="Where anything physical goes, and what we quote on invoices."
      icon={<PinIcon size={15} />}
    >
      <form onSubmit={form.handleSubmit(onSave)} className="space-y-4">
        <div>
          <label className={labelCls}>Address line 1</label>
          <input {...form.register("addressLine1")} className={inputCls} placeholder="123 Main Street" />
        </div>
        <div>
          <label className={labelCls}>Address line 2</label>
          <input {...form.register("addressLine2")} className={inputCls} placeholder="Apt, suite, floor (optional)" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {FIELDS.map(f => (
            <div key={f.name}>
              <label className={labelCls}>{f.label}</label>
              <input {...form.register(f.name)} className={inputCls} placeholder={f.placeholder} />
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" disabled={form.formState.isSubmitting} className={primaryBtnCls}>
            {form.formState.isSubmitting ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Section>
  )
}
