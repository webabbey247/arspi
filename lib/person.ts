/** How a person is named on screen: "First Last", or their email when the
 *  profile has no name yet. Pure, so server and client agree. */
type Profile = { firstName?: string | null; lastName?: string | null } | null | undefined

export function fullName(profile: Profile): string {
  return [profile?.firstName, profile?.lastName].filter(Boolean).join(" ")
}

export function personName(person: { email: string; profile?: Profile }): string {
  return fullName(person.profile) || person.email
}
