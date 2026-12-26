"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { isStaffRole, STAFF_ENROLMENT_MESSAGE } from "@/lib/enrolment"

/** The program page's "Enroll Now" button. It opens the enrollment summary
 *  (/programs/[slug]/enroll), where the learner reviews the terms, confirms
 *  the entry requirements and pays. Staff see why they can't enroll. */
export default function EnrollCTA({
  programSlug,
  className,
  children,
  staffNote = true,
}: {
  programSlug: string
  className?:  string
  children:    React.ReactNode
  /** Explain under the button why staff can't enrol. Off where there's no
   *  room for a second line (the mobile enrol bar). */
  staffNote?:  boolean
}) {
  // Staff cannot enrol. The server refuses it either way; this is so the
  // button says so up front instead of failing after a click.
  const [isStaff, setIsStaff] = useState(false)
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    fetch("/api/auth/me")
      .then(r => (r.ok ? r.json() : null))
      .then(me => { if (!cancelled) setIsStaff(isStaffRole(me?.role)) })
      // A signed-out visitor is not staff, and a failed check must not block
      // enrolment — the server is the one that decides.
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  if (isStaff) {
    return (
      // The page's button styling (fixed height, background, uppercase) goes
      // on the button itself; wrapping the note in it made the note spill out
      // of a 48px blue box and over the Share link below.
      <div className={staffNote ? "w-full" : "shrink-0"}>
        <Button disabled title={STAFF_ENROLMENT_MESSAGE} className={`${className ?? ""} cursor-not-allowed`}>Not available to staff</Button>
        {staffNote && (
          <p className="mt-2 font-body text-[12.5px] leading-relaxed text-[#69708A] normal-case tracking-normal">{STAFF_ENROLMENT_MESSAGE}</p>
        )}
      </div>
    )
  }

  return (
    <Button onClick={() => router.push(`/programs/${programSlug}/enroll`)} className={className}>
      {children}
    </Button>
  )
}
