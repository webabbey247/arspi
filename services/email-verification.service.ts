import "server-only"
import crypto from "crypto"
import { db } from "@/lib/db"
import { sendEmailVerificationEmail } from "@/lib/email"
import { absoluteAppUrl } from "@/lib/app-url"

const EXPIRES_IN_HOURS = 24

// Deterministic SHA-256 so we can look up the user by the hashed token. The
// raw token is only emailed; the DB never sees it.
function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex")
}

export async function sendVerificationEmail(userId: string): Promise<void> {
  const user = await db.user.findUnique({
    where:  { id: userId },
    select: { email: true },
  })
  if (!user) throw new Error("User not found")

  const rawToken = crypto.randomBytes(32).toString("hex")
  const expires  = new Date(Date.now() + EXPIRES_IN_HOURS * 60 * 60 * 1000)

  await db.user.update({
    where: { id: userId },
    data:  { emailVerificationToken: hashToken(rawToken), emailVerificationExpires: expires },
  })

  const verifyLink = absoluteAppUrl(`/email-verification?token=${rawToken}`)
  await sendEmailVerificationEmail(user.email, verifyLink)
}

export async function verifyEmailToken(
  rawToken: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await db.user.findUnique({
    where:  { emailVerificationToken: hashToken(rawToken) },
    select: { id: true, emailVerified: true, emailVerificationExpires: true },
  })

  if (!user) {
    return { ok: false, error: "Invalid or expired verification link." }
  }
  if (user.emailVerified) {
    return { ok: true } // idempotent — already verified
  }
  if (!user.emailVerificationExpires || user.emailVerificationExpires < new Date()) {
    return { ok: false, error: "This link has expired. Please request a new one." }
  }

  await db.user.update({
    where: { id: user.id },
    data:  { emailVerified: true, emailVerificationToken: null, emailVerificationExpires: null },
  })

  return { ok: true }
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const user = await db.user.findUnique({
    where:  { email },
    select: { id: true, emailVerified: true },
  })
  // Silently do nothing — don't leak whether the address exists or is already verified
  if (!user || user.emailVerified) return

  await sendVerificationEmail(user.id)
}
