import { NextRequest, NextResponse } from "next/server"
import { issueCertificate, getAllCertificates } from "@/services/certificate.service"
import { z } from "zod"
import { personName } from "@/lib/person"
import { requireApiRole } from "@/lib/guard"

const issueSchema = z.object({
  userId:   z.string().min(1),
  courseId: z.string().min(1),
})

/** GET /api/certificates — list every issued certificate (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const certificates = await getAllCertificates()
    return NextResponse.json({
      certificates: certificates.map(c => ({
        id:         c.id,
        verifyCode: c.verifyCode,
        number:     c.number,
        issuedAt:   c.issuedAt.toISOString(),
        expiresAt:  c.expiresAt?.toISOString() ?? null,
        user: {
          id:    c.user.id,
          email: c.user.email,
          name:  personName(c.user),
        },
        course: { id: c.course.id, title: c.course.title, slug: c.course.slug },
      })),
    })
  } catch (error) {
    console.error("[GET /api/certificates]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** POST /api/certificates — manually issue a certificate for a completed enrollment (admin only) */
export async function POST(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const body   = await req.json()
    const parsed = issueSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      )
    }

    const result = await issueCertificate(parsed.data.userId, parsed.data.courseId)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({
      certificate: {
        id:         result.data.id,
        verifyCode: result.data.verifyCode,
        issuedAt:   result.data.issuedAt.toISOString(),
      },
    })
  } catch (error) {
    console.error("[POST /api/certificates]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
