import { useEffect, useState } from "react"
import { toast } from "sonner"
import type { AccountProfile } from "@/services/profile.service"
import type { Role } from "./settings-ui"
import { EMPTY_PROFILE_VALUES, splitPhone, type ProfileValues } from "./useProfileForm"

type Me = { role?: Role; firstName?: string | null; lastName?: string | null; email?: string }

/** Loads the signed-in account: the profile, the role, and the values the
 *  profile form starts from. Callers render nothing but a skeleton until
 *  `loading` is false, so forms can take these as their default values. */
export function useAccount() {
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [role,    setRole]    = useState<Role>("USER")
  const [loading, setLoading] = useState(true)
  const [profileDefaults, setProfileDefaults] = useState<ProfileValues>(EMPTY_PROFILE_VALUES)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [profileRes, meRes] = await Promise.all([
          fetch("/api/account/profile"),
          fetch("/api/auth/me"),
        ])
        if (cancelled) return

        let me: Me | null = null
        if (meRes.ok) {
          me = await meRes.json()
          if (me?.role) setRole(me.role as Role)
        }

        if (profileRes.ok) {
          const data = (await profileRes.json()) as AccountProfile
          setProfile(data)
          const { code: phoneCode, number: phoneNumber } = splitPhone(data.phone)
          setProfileDefaults({
            firstName:        data.firstName    ?? me?.firstName ?? "",
            lastName:         data.lastName     ?? me?.lastName  ?? "",
            phoneCountryCode: phoneCode,
            phone:            phoneNumber,
            country:          data.country      ?? "",
            jobTitle:         data.jobTitle     ?? "",
            organisation:     data.organisation ?? "",
            bio:              data.bio          ?? "",
            dateOfBirth:      data.dateOfBirth ? data.dateOfBirth.slice(0, 10) : "",
          })
        } else if (me) {
          setProfileDefaults({
            ...EMPTY_PROFILE_VALUES,
            firstName: me.firstName ?? "",
            lastName:  me.lastName  ?? "",
          })
          if (me.email) {
            setProfile({
              email:        me.email,
              firstName:    me.firstName ?? null,
              lastName:     me.lastName  ?? null,
              avatar:       null,
              bio:          null,
              phone:        null,
              country:      null,
              jobTitle:     null,
              organisation: null,
              addressLine1: null,
              addressLine2: null,
              city:         null,
              state:        null,
              postalCode:   null,
              dateOfBirth:  null,
              language:     null,
              timezone:     null,
              emailOptIn:   false,
              // This branch only runs when the profile endpoint failed, so the
              // account facts are genuinely unknown rather than empty. The UI
              // reads them as "—" instead of asserting anything.
              role:          me.role ?? "USER",
              status:        "",
              emailVerified: false,
              createdAt:     "",
              providers:     [],
            })
          }
        }
      } catch {
        toast.error("Could not load your account details.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  return { profile, setProfile, role, loading, profileDefaults }
}
