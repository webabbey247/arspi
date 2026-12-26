import { db } from "@/lib/db"
import type { Role } from "@prisma/client"
import type { BasicInfoInput } from "@/lib/validators/onboarding"
import { notifySafely } from "@/services/notification.service"
import { notifyNewStudent } from "@/services/notification-events.service"
import { hashPassword, verifyPassword } from "@/lib/password-hash"
import { recordSignupConsent } from "@/services/consent.service"

export type CreateUserResult =
  | { success: true; userId: string }
  | { success: false; conflict: true }

export async function createUser(input: BasicInfoInput): Promise<CreateUserResult> {
  const { email, password, acceptTerms, confirmAge, marketing } = input

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  })

  if (existing) return { success: false, conflict: true }

  const hashedPassword = await hashPassword(password)

  const user = await db.$transaction(async tx => {
    const created = await tx.user.create({
      data: { email, password: hashedPassword, role: "USER" },
      select: { id: true },
    })
    await recordSignupConsent(created.id, { acceptTerms, confirmAge, marketing }, tx)
    return created
  })
  notifySafely(() => notifyNewStudent({ id: user.id, email }))

  return { success: true, userId: user.id }
}

// ── Login ──────────────────────────────────────────────────────────────────

export type LoginUserResult =
  | { success: true; user: { id: string; email: string; role: Role; firstName: string | null; lastName: string | null; hasProfile: boolean; hasInterests: boolean; emailVerified: boolean } }
  | { success: false; reason: "not_found" | "invalid_password" | "disabled" }

export async function loginUser(email: string, password: string): Promise<LoginUserResult> {
  const user = await db.user.findUnique({
    where: { email },
    include: { profile: { select: { firstName: true, lastName: true } } },
  })

  if (!user)          return { success: false, reason: "not_found" }
  if (!user.password) return { success: false, reason: "invalid_password" } // OAuth-only account

  const valid = await verifyPassword(password, user.password)
  if (!valid) return { success: false, reason: "invalid_password" }

  // Checked only after the password is proven correct — an unauthenticated
  // prober who doesn't know the password should never learn an account is
  // disabled just from its email.
  if (user.status !== "ACTIVE") return { success: false, reason: "disabled" }

  return {
    success: true,
    user: {
      id:           user.id,
      email:        user.email,
      role:         user.role,
      firstName:    user.profile?.firstName ?? null,
      lastName:     user.profile?.lastName  ?? null,
      hasProfile:    user.hasProfile,
      hasInterests:  user.hasInterests,
      emailVerified: user.emailVerified,
    },
  }
}
