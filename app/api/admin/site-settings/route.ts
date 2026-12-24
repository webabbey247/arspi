import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiRole } from "@/lib/guard"
import { getContactDetails, updateContactDetails } from "@/services/site-settings.service"

/** Blank clears a field. */
const optional = (schema: z.ZodString) =>
  z.union([schema, z.literal("")]).nullable().transform(v => v || null)

const contactSchema = z.object({
  contactEmail: optional(z.string().trim().email("Enter a valid email address.").max(255)),
  contactPhone: optional(z.string().trim().regex(/^[+\d\s\-().]{7,30}$/, "Enter a valid phone number.")),
})

/** GET /api/admin/site-settings — the public contact details (admin only) */
export async function GET() {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response
    return NextResponse.json({ contact: await getContactDetails() })
  } catch (error) {
    console.error("[GET /api/admin/site-settings]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}

/** PUT /api/admin/site-settings — save the public contact details (admin only) */
export async function PUT(req: NextRequest) {
  try {
    const guard = await requireApiRole("ADMIN")
    if (!guard.ok) return guard.response

    const parsed = contactSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 })
    }
    return NextResponse.json({ contact: await updateContactDetails(parsed.data) })
  } catch (error) {
    console.error("[PUT /api/admin/site-settings]", error)
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 })
  }
}
