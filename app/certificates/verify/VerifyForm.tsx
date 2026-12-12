import { VERIFY_HOME } from "@/lib/certificate-ref"

/** Plain GET form: works without JavaScript and lands on /certificates/verify?number=…,
 *  which redirects to the certificate's own page. */
export default function VerifyForm({ defaultValue = "", error }: { defaultValue?: string; error?: string }) {
  return (
    <form action={VERIFY_HOME} method="get" className="flex flex-col gap-2">
      <label htmlFor="certificate-number" className="font-body text-[0.8125rem] font-semibold text-ink">
        Certificate number
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="certificate-number"
          name="number"
          defaultValue={defaultValue}
          placeholder="ARPS-2026-00042"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby="certificate-number-help"
          className="flex-1 h-11 px-3.5 rounded-sm border border-[#0474C4]/25 bg-white font-mono text-[0.9375rem] tracking-wide text-ink placeholder:text-slate-400 focus:outline-none focus:border-[#0474C4] focus:ring-2 focus:ring-[#0474C4]/15"
        />
        <button
          type="submit"
          className="h-11 px-6 rounded-sm bg-[#0474C4] text-white font-body text-[0.875rem] font-semibold hover:bg-[#035E9F] transition-colors cursor-pointer"
        >
          Verify
        </button>
      </div>
      <p id="certificate-number-help" className={`font-body text-[0.8125rem] ${error ? "text-red-600" : "text-slate-500"}`}>
        {error ?? "It's printed at the bottom left of the certificate, under “Certificate No.”"}
      </p>
    </form>
  )
}
