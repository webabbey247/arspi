import { NextResponse } from "next/server"
import { clearSession } from "@/lib/session"
import { APP_URL } from "@/lib/app-url"

// POST-only so logout can't be triggered by an attacker embedding
// <img src="/api/auth/logout"> on a third-party page.
export async function POST() {
  await clearSession()
  return NextResponse.redirect(
    new URL("/login", APP_URL),
    303, // See Other — browser follows with GET after the POST
  )
}
