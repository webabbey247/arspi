import { toast } from "sonner"
import type { AccountProfile } from "@/services/profile.service"

/** PATCH the signed-in user's profile. On failure shows the server's error
 *  (or `errorMessage`) as a toast and returns null; on success returns the
 *  updated profile. */
export async function patchProfile(
  body: Record<string, unknown>,
  errorMessage: string,
): Promise<AccountProfile | null> {
  const resp = await fetch("/api/account/profile", {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  })
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}))
    toast.error(err.error ?? errorMessage)
    return null
  }
  return (await resp.json()) as AccountProfile
}
