import { NextRequest, NextResponse } from "next/server"
import { requireStaff } from "@/lib/guard"
import { resolveStaffFile, type StaffFileAccess } from "@/services/file-scan.service"
import { instructorMayOpenFile } from "@/services/file-access.service"

// Retrying a failed scan can take a while for a large file.
export const maxDuration = 120

const MESSAGES: Record<Exclude<StaffFileAccess, { ok: true }>["reason"], { title: string; body: string; status: number }> = {
  blocked:     { status: 403, title: "File blocked",            body: "This file failed the malware scan and was removed. Ask the sender for a clean copy." },
  scanning:    { status: 409, title: "Still being checked",     body: "This file is still being scanned for malware. Try again in a minute." },
  unavailable: { status: 503, title: "File can't be opened yet", body: "The malware scan couldn't be completed. Try again shortly; if it keeps happening, check the Cloudmersive key and service status." },
}

const NOT_YOURS = { status: 403, title: "Not available", body: "This file isn't part of a course you teach." }

function page({ title, body, status }: { title: string; body: string; status: number }) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#171C35">
<h1 style="font-size:1.25rem">${title}</h1><p style="color:#69708A;line-height:1.5">${body}</p></body></html>`
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })
}

/** GET /api/files/open?url=… — staff open uploaded files through here, so a
 *  file is only handed over once it has passed the malware scan, and an
 *  instructor only gets files handed in on their own courses. */
export async function GET(req: NextRequest) {
  const guard = await requireStaff()
  if (!guard.ok) return guard.response

  const url = req.nextUrl.searchParams.get("url")
  if (!url) return NextResponse.json({ error: "Missing url." }, { status: 400 })

  if (guard.session.role === "INSTRUCTOR" && !(await instructorMayOpenFile(guard.session.sub, url))) {
    return page(NOT_YOURS)
  }

  const access = await resolveStaffFile(url)
  return access.ok ? NextResponse.redirect(access.url) : page(MESSAGES[access.reason])
}
