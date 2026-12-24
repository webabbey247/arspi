"use client"

import { useState } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { yupResolver } from "@hookform/resolvers/yup"
import { Loader2 } from "lucide-react"
import { BUDGETS, CONSULTATION_DEFAULTS, SERVICE_AREAS, TIMELINES } from "@/lib/consulting"
import { consultationSchema, type ConsultationInput } from "@/lib/validators/consulting"

const controlCls =
  "w-full min-h-11.5 rounded-md border border-[#cfd8e3] bg-[#fbfcfe] px-3.25 py-2.75 font-body text-base text-[#1b2438] " +
  "focus:border-[#0474C4] focus:outline-none focus:ring-3 focus:ring-[#0474C4]/15 aria-invalid:border-[#c0392b]"

function Field({ id, label, required, error, full, children }: {
  id: string; label: string; required?: boolean; error?: string; full?: boolean; children: React.ReactNode
}) {
  return (
    <div className={`grid gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <label htmlFor={id} className="font-body text-[0.8125rem] font-semibold text-[#06457F]">
        {label} {required && <span className="text-[#c0392b]">*</span>}
      </label>
      {children}
      {error && <p className="font-body text-[0.75rem] text-[#c0392b]">{error}</p>}
    </div>
  )
}

/** "Request a proposal": saved as a consultation request for the admins. */
export default function ProposalForm() {
  const [sent, setSent]           = useState<string | null>(null)
  const [serverError, setError]   = useState("")
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ConsultationInput>({
    resolver:      yupResolver(consultationSchema) as Resolver<ConsultationInput>,
    defaultValues: CONSULTATION_DEFAULTS,
  })

  async function onSubmit(data: ConsultationInput) {
    setError("")
    try {
      const res  = await fetch("/api/consulting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? "Something went wrong. Please try again."); return }
      setSent(json.message)
      reset()  // back to the empty form and the default choices
    } catch {
      setError("Network error. Please try again.")
    }
  }

  // Shared props for each input: its id, validation state and registration.
  const control = (name: keyof ConsultationInput) => ({
    id: `p-${name}`, className: controlCls, "aria-invalid": errors[name] ? true : undefined, ...register(name),
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-x-4.5 gap-y-4 sm:grid-cols-2 rounded-[10px] bg-white p-5.5 sm:p-7.5 text-[#1b2438]">
      <Field id="p-fullName" label="Full name" required error={errors.fullName?.message}>
        <input autoComplete="name" {...control("fullName")} />
      </Field>
      <Field id="p-organisation" label="Organisation" required error={errors.organisation?.message}>
        <input autoComplete="organization" {...control("organisation")} />
      </Field>
      <Field id="p-email" label="Email address" required error={errors.email?.message}>
        <input type="email" autoComplete="email" {...control("email")} />
      </Field>
      <Field id="p-phone" label="Phone number" error={errors.phone?.message}>
        <input type="tel" autoComplete="tel" {...control("phone")} />
      </Field>
      <Field id="p-serviceArea" label="Service area" full>
        <select {...control("serviceArea")}>{SERVICE_AREAS.map(o => <option key={o}>{o}</option>)}</select>
      </Field>
      <Field id="p-timeline" label="Timeline">
        <select {...control("timeline")}>{TIMELINES.map(o => <option key={o}>{o}</option>)}</select>
      </Field>
      <Field id="p-budget" label="Budget range">
        <select {...control("budget")}>{BUDGETS.map(o => <option key={o}>{o}</option>)}</select>
      </Field>
      <Field id="p-message" label="Tell us about your project" required full error={errors.message?.message}>
        <textarea rows={5} {...control("message")} className={`${controlCls} min-h-30 resize-y`} />
      </Field>

      {serverError && <p role="alert" className="sm:col-span-2 font-body text-[0.875rem] text-[#c0392b]">{serverError}</p>}

      {sent ? (
        <p role="status" className="sm:col-span-2 rounded-md border-l-4 border-[#0474C4] bg-[#e8f3fc] px-4.5 py-4 font-body font-medium text-[#06457F]">{sent}</p>
      ) : (
        <button
          type="submit" disabled={isSubmitting}
          className="sm:col-span-2 justify-self-start inline-flex items-center justify-center gap-2 min-h-12 px-6.5 rounded-md bg-[#0474C4] hover:bg-[#035d9e] text-white font-body text-[0.9375rem] font-semibold tracking-[0.06em] uppercase disabled:opacity-60 cursor-pointer transition-colors"
        >
          {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
          Request a Proposal
        </button>
      )}
    </form>
  )
}
