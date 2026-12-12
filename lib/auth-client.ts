/** Sign out of this device. A full page load rather than router.push, so no
 *  signed-in client state (caches, stores) survives into the next page. */
export async function logout(): Promise<void> {
  const resp = await fetch("/api/auth/logout", { method: "POST" })
  window.location.assign(resp.redirected ? resp.url : "/login")
}
