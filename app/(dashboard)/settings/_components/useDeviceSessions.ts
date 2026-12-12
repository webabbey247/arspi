import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import type { DeviceSession } from "@/services/session.service"

/** The signed-in user's device sessions, with revoke-one and revoke-others.
 *  Only mounted for operators, so only they pay for the request. */
export function useDeviceSessions() {
  const [sessions, setSessions] = useState<DeviceSession[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  // False until the user_sessions migration has been applied.
  const [ready,          setReady]          = useState(true)
  const [revokingId,     setRevokingId]     = useState<string | null>(null)
  const [revokingOthers, setRevokingOthers] = useState(false)
  const otherSessions = sessions.filter(sn => !sn.current).length

  const load = useCallback(async () => {
    try {
      const resp = await fetch("/api/account/sessions")
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}))
        setError(d.error ?? "Could not load your sessions.")
        return
      }
      const data = await resp.json()
      setSessions(data.sessions ?? [])
      setReady(data.available !== false)
      setError(null)
    } catch {
      setError("Could not load your sessions.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function revokeOne(id: string) {
    setRevokingId(id)
    try {
      const resp = await fetch(`/api/account/sessions/${id}`, { method: "DELETE" })
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}))
        toast.error(d.error ?? "Could not sign that session out.")
        return
      }
      setSessions(prev => prev.filter(s => s.id !== id))
      toast.success("That device will be signed out within 15 minutes.")
    } finally {
      setRevokingId(null)
    }
  }

  async function revokeOthers() {
    setRevokingOthers(true)
    try {
      const resp = await fetch("/api/account/sessions", { method: "DELETE" })
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}))
        toast.error(d.error ?? "Could not sign the other sessions out.")
        return
      }
      const { revoked } = await resp.json()
      setSessions(prev => prev.filter(s => s.current))
      toast.success(revoked === 0
          ? "There were no other sessions."
          : `${revoked} session${revoked === 1 ? "" : "s"} will be signed out within 15 minutes.`)
    } finally {
      setRevokingOthers(false)
    }
  }

  return { sessions, loading, error, ready, otherSessions, revokingId, revokingOthers, revokeOne, revokeOthers }
}
