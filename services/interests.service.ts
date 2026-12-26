import { db } from "@/lib/db"
import type { LearningInterestsInput } from "@/lib/validators/onboarding"

export async function saveInterests(input: LearningInterestsInput): Promise<void> {
  // The marketing choice is made with the sign-up tick boxes, not here.
  const { userId, interests, referralSource } = input

  await db.profile.upsert({
    where:  { userId },
    create: { userId, interests, referralSource },
    update: { interests, referralSource },
  })

  await db.user.update({
    where: { id: userId },
    data:  { hasInterests: true },
  })
}
