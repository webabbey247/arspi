import { db } from "@/lib/db"
import { bumpSiteSettingsCache } from "@/lib/public-cache"

const ID = "default"

export type ContactDetails = { contactEmail: string | null; contactPhone: string | null }

/** The public contact details; empty until an admin sets them. */
export async function getContactDetails(): Promise<ContactDetails> {
  const row = await db.siteSetting.findUnique({
    where:  { id: ID },
    select: { contactEmail: true, contactPhone: true },
  })
  return row ?? { contactEmail: null, contactPhone: null }
}

export async function updateContactDetails(input: ContactDetails): Promise<ContactDetails> {
  const row = await db.siteSetting.upsert({
    where:  { id: ID },
    create: { id: ID, ...input },
    update: input,
    select: { contactEmail: true, contactPhone: true },
  })
  bumpSiteSettingsCache()
  return row
}
