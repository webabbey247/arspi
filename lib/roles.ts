/** Each role's dashboard. Pure (no server imports) so the proxy, server
 *  pages and client components can all share it. */
export const ROLE_HOME = {
  ADMIN:      "/administrator",
  INSTRUCTOR: "/instructor",
  USER:       "/student",
} as const satisfies Record<string, string>

/** Dashboard for a role, or "/" for an unknown one. */
export function roleHome(role: string | null | undefined): string {
  return (role && ROLE_HOME[role as keyof typeof ROLE_HOME]) || "/"
}
