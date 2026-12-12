import { InlineSkeleton } from "@/components/ui/skeleton"
import { logout } from "@/lib/auth-client"
import { OpsCard } from "./settings-ui"
import { useDeviceSessions } from "./useDeviceSessions"

/** Relative where it reads better than a timestamp, absolute once it is old
 *  enough that "12 days ago" stops being useful. */
function fmtWhen(iso: string) {
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) return "—"
  const mins = Math.round((Date.now() - then.getTime()) / 60000)
  if (mins < 1)    return "just now"
  if (mins < 60)   return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24)    return `${hrs} hour${hrs === 1 ? "" : "s"} ago`
  const days = Math.round(hrs / 24)
  if (days <= 7)   return `${days} day${days === 1 ? "" : "s"} ago`
  return then.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/** Sessions — real rows from user_sessions, not a stand-in. A revoked device
 *  keeps its unexpired access token until it runs out, so the copy promises
 *  "within 15 minutes" rather than an instant kill. */
export function SessionsCard() {
  const {
    sessions, loading, error, ready, otherSessions,
    revokingId, revokingOthers, revokeOne, revokeOthers,
  } = useDeviceSessions()

  return (
    <OpsCard
      title="Sessions"
      note="Browsers and devices signed in to your account."
    >
      {loading ? (
        <InlineSkeleton rows={2} />
      ) : error ? (
        <p className="text-[13px] text-amber-700">{error}</p>
      ) : !ready ? (
        <div className="rounded-[12px] border border-dashed border-[#DFE2ED] px-4 py-5">
          <p className="text-[13.5px] font-bold text-[#171C35]">Session tracking isn&apos;t set up yet</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#69708A]">
            The <code className="font-mono text-[12.5px]">user_sessions</code> table has not been created,
            so there is nothing to list. Run the migration, then restart the dev server:
          </p>
          <pre className="mt-2.5 overflow-x-auto rounded-[9px] bg-[#F5F6FB] px-3 py-2.5 text-[12px] leading-relaxed text-[#171C35]">
npm run db:exec -- prisma/manual-migrations/add_user_sessions.sql{"\n"}npx prisma generate</pre>
          <p className="mt-2.5 text-[12.5px] text-[#8A90A6]">
            Signing in still works meanwhile — session records are written only when the table exists.
          </p>
        </div>
      ) : (
        <>
          <p className="text-[14px] font-extrabold text-[#171C35]">
            {sessions.length} active session{sessions.length === 1 ? "" : "s"}
          </p>
          <p className="mt-0.5 text-[13px] text-[#69708A]">
            {otherSessions === 0
              ? "Just this one."
              : `This one, plus ${otherSessions} other${otherSessions === 1 ? "" : "s"}.`}
            {" "}Signing a device out takes effect within 15 minutes.
          </p>

          <ul className="mt-4 space-y-2.5">
            {sessions.map(sn => (
              <li
                key={sn.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#DFE2ED] bg-[#FAFAFF] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold text-[#171C35]">
                    {sn.browser} on {sn.os}
                    {sn.current && (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] tracking-[0.08em] uppercase font-extrabold text-emerald-700">
                        This device
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#8A90A6]">
                    {sn.ipAddress ?? "IP unknown"} · last active {fmtWhen(sn.lastSeenAt)}
                  </p>
                </div>
                {!sn.current && (
                  <button
                    type="button"
                    disabled={revokingId === sn.id}
                    onClick={() => revokeOne(sn.id)}
                    className="shrink-0 rounded-[9px] border border-[#DFE2ED] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#69708A] hover:border-red-300 hover:text-red-600 disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {revokingId === sn.id ? "Signing out…" : "Sign out"}
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[#DFE2ED] pt-4">
            <button
              type="button"
              disabled={otherSessions === 0 || revokingOthers}
              onClick={revokeOthers}
              className="rounded-[10px] border border-[#DFE2ED] bg-white px-4 py-2 text-[13px] font-semibold text-[#171C35] hover:border-red-300 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer transition-colors"
            >
              {revokingOthers ? "Signing out…" : "Sign out other sessions"}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-[10px] px-4 py-2 text-[13px] font-semibold text-[#69708A] hover:text-red-600 cursor-pointer transition-colors"
            >
              Sign out this device
            </button>
          </div>
        </>
      )}
    </OpsCard>
  )
}
