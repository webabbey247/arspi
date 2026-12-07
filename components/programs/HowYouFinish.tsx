import Link from "next/link"

/** How long marking usually takes, as told to learners. A single place to
 *  change it if the institute's turnaround changes. */
export const MARKING_TURNAROUND = "within 7 days"

export type FinishPolicy = {
  gradingEnabled:    boolean
  quizWeight:        number
  projectWeight:     number
  passMark:          number
  componentPassMark: number
}

/**
 * "How you finish": marking, where grades appear, resubmitting, and the
 * certificate. Shown on the course player's Overview tab and inside the
 * final-project block, so a learner never has to guess what happens after
 * they hand their work in.
 */
export default function HowYouFinish({
  policy, onOpenGrades, compact,
}: {
  policy: FinishPolicy
  /** Opens the Assessments tab, when shown inside the player. */
  onOpenGrades?: () => void
  /** Tighter spacing for use inside a lesson block. */
  compact?: boolean
}) {
  const grades = onOpenGrades ? (
    <button type="button" onClick={onOpenGrades} className="font-bold text-[#6655DF] underline underline-offset-2 cursor-pointer">
      Assessments
    </button>
  ) : <strong>Assessments</strong>

  const steps: { title: string; body: React.ReactNode }[] = [
    {
      title: "Marking",
      body: <>A facilitator marks each assignment and the final project, usually {MARKING_TURNAROUND} of you submitting. You&apos;ll get a notification when your marks are released.</>,
    },
    {
      title: "Where your grades appear",
      body: <>Marks and feedback appear under each piece of work in its lesson, and your overall grade is in the {grades} tab of this course.</>,
    },
    policy.gradingEnabled
      ? {
          title: "What you need to pass",
          body: <>
            At least <strong>{policy.passMark}%</strong> overall. Coursework (the module assignments) counts for {policy.quizWeight}% and
            the final project for {policy.projectWeight}%, and you need at least {policy.componentPassMark}% in each part.
          </>,
        }
      : {
          title: "What you need to finish",
          body: <>Complete every lesson and hand in the work each module asks for.</>,
        },
    {
      title: "If you're below the pass mark",
      body: <>Your facilitator returns the work with feedback. Open it in its lesson, choose <strong>Revise and resubmit</strong>, and upload your new version. Your highest mark counts.</>,
    },
    {
      title: "Your certificate",
      body: <>Once you pass, your certificate is issued automatically. You&apos;ll find it under{" "}
        <Link href="/student/certificates" className="font-bold text-[#6655DF] underline underline-offset-2">Certificates</Link> in your dashboard,
        and we&apos;ll email you when it&apos;s ready.</>,
    },
  ]

  return (
    <section className={compact
      ? "mt-3 rounded-[12px] border border-[#E7E5FB] bg-[#FAFAFF] px-4 py-3.5"
      : "rounded-[14px] border border-[#DFE2ED] bg-white px-4 py-4 sm:px-5"}>
      <h3 className="text-[11px] tracking-[0.12em] uppercase font-extrabold text-[#6655DF]">How you finish</h3>
      <ol className="mt-2.5 space-y-2.5">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="w-5 h-5 mt-0.5 rounded-full bg-[#EEECFF] text-[#6655DF] text-[11px] font-extrabold flex items-center justify-center shrink-0">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-[#171C35]">{s.title}</p>
              <p className="text-[13px] leading-relaxed text-[#69708A] mt-0.5">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
