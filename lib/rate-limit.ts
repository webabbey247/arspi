import { NextRequest, NextResponse } from "next/server"

/** Fixed-window in-memory rate limiter.
 *
 *  Trade-offs:
 *  - On Vercel/serverless, each instance keeps its own counter, so the
 *    effective rate is per-instance — still raises attack cost but isn't
 *    a hard ceiling. Swap this module's `hits` Map for an Upstash/Redis
 *    backend if you need strict global limits.
 *  - On standalone Node (cPanel / `next start`), counters are shared
 *    across the whole process.
 */

type Entry = { count: number; resetAt: number }
const hits = new Map<string, Entry>()

function cleanupIfBig() {
  if (hits.size < 1000) return
  const now = Date.now()
  for (const [key, entry] of hits) {
    if (entry.resetAt <= now) hits.delete(key)
  }
}

export type RateLimitResult = {
  allowed:     boolean
  remaining:   number
  retryAfter:  number // seconds until window resets
}

export function rateLimit(opts: {
  key:      string
  limit:    number
  windowMs: number
}): RateLimitResult {
  cleanupIfBig()
  const now   = Date.now()
  const entry = hits.get(opts.key)

  if (!entry || entry.resetAt <= now) {
    hits.set(opts.key, { count: 1, resetAt: now + opts.windowMs })
    return { allowed: true, remaining: opts.limit - 1, retryAfter: Math.ceil(opts.windowMs / 1000) }
  }

  if (entry.count >= opts.limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((entry.resetAt - now) / 1000) }
  }

  entry.count++
  return { allowed: true, remaining: opts.limit - entry.count, retryAfter: Math.ceil((entry.resetAt - now) / 1000) }
}

/**
 * The caller's IP for rate limiting, preferring values a client can't forge.
 *
 * The left-most X-Forwarded-For entry is whatever the client sent, so keying
 * on it let anyone dodge every limit by sending a fresh fake header. Instead:
 *   1. x-vercel-forwarded-for — set by Vercel's edge, not passed through;
 *   2. x-real-ip — set by the reverse proxy (Vercel, nginx/cPanel);
 *   3. the RIGHT-most X-Forwarded-For entry — the one our own proxy appended.
 */
export function getClientIp(req: NextRequest | Request): string {
  return clientIpFromHeaders(req.headers)
}

/** Same as getClientIp, for server components, which have headers() but no
 *  request. Unidentifiable callers share one "unknown" bucket. */
export function clientIpFromHeaders(h: Headers): string {
  const vercel = h.get("x-vercel-forwarded-for")
  if (vercel) return vercel.split(",")[0]!.trim()
  const real = h.get("x-real-ip")
  if (real) return real.trim()
  const xff = h.get("x-forwarded-for")
  if (xff) {
    const parts = xff.split(",").map(p => p.trim()).filter(Boolean)
    if (parts.length) return parts[parts.length - 1]!
  }
  return "unknown"
}

export type RateLimitPolicy = { name: string; limit: number; windowMs: number; extraKey?: string }

/** Counts one hit for this caller against a named policy. For pages, where
 *  there's no response to return: show a "slow down" message instead. */
export function checkRateLimit(h: Headers, opts: RateLimitPolicy): RateLimitResult {
  const key = `${opts.name}:${clientIpFromHeaders(h)}${opts.extraKey ? `:${opts.extraKey}` : ""}`
  return rateLimit({ key, limit: opts.limit, windowMs: opts.windowMs })
}

/** Returns a 429 response if the caller has exceeded the limit, else null.
 *  Usage at the top of a route handler:
 *    const limited = enforceRateLimit(req, { name: "login", limit: 10, windowMs: 15 * 60_000 })
 *    if (limited) return limited
 */
export function enforceRateLimit(
  req: NextRequest | Request,
  opts: RateLimitPolicy,
): NextResponse | null {
  const r = checkRateLimit(req.headers, opts)
  if (r.allowed) return null

  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: {
        "Retry-After":           String(r.retryAfter),
        "X-RateLimit-Limit":     String(opts.limit),
        "X-RateLimit-Remaining": "0",
      },
    },
  )
}
