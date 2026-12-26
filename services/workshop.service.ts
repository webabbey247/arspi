import { db } from "@/lib/db"
import { WorkshopPaymentMethod, WorkshopType, WorkshopCategory, WorkshopRegistrationStatus } from "@prisma/client"
import type { WorkshopRegistrationPayload } from "@/lib/validators/workshop"
import { notifySafely } from "@/services/notification.service"
import { notifyWorkshopRegistration } from "@/services/notification-events.service"
import { bumpWorkshopsPublicCache } from "@/lib/public-cache"
import { slugify } from "@/lib/slug"
import { computeDurationHours, normalizeFacilitators } from "@/lib/workshop-helpers"
import { sendWorkshopConfirmationEmail } from "@/lib/email"

export type { WorkshopType, WorkshopCategory, WorkshopRegistrationStatus }
export type { Facilitator } from "@/lib/workshop-helpers"

// ── Registration (existing) ───────────────────────────────────────────────────

export type WorkshopRegistrationResult =
  | { success: true; id: string; duplicate: boolean }
  | { success: false; error: string }

export async function registerForWorkshop(
  input: WorkshopRegistrationPayload
): Promise<WorkshopRegistrationResult> {
  // Registering twice is a no-op: the caller answers exactly as for a new
  // registration, so the reply never reveals that an email was already on
  // the list.
  if (input.workshopId) {
    const existing = await db.workshopRegistration.findFirst({
      where:  { workshopId: input.workshopId, email: { equals: input.email, mode: "insensitive" } },
      select: { id: true },
    })
    if (existing) return { success: true, id: existing.id, duplicate: true }
  }

  const registration = await db.workshopRegistration.create({
    data: {
      firstName:     input.firstName,
      lastName:      input.lastName,
      email:         input.email,
      organisation:  input.organisation ?? null,
      workshopTitle: input.workshopTitle,
      workshopDate:  input.workshopDate,
      workshopTime:  input.workshopTime,
      fee:           input.fee,
      paymentMethod: input.paymentMethod
        ? (input.paymentMethod as WorkshopPaymentMethod)
        : null,
      // Free workshops are confirmed immediately; paid workshops use the Stripe checkout flow
      status:     input.fee === 0 ? "CONFIRMED" : "PENDING",
      workshopId: input.workshopId ?? null,
    },
    select: { id: true, status: true },
  })
  // Free registrations are confirmed now; paid ones alert from the Stripe
  // webhook once payment succeeds.
  if (registration.status === "CONFIRMED") {
    notifySafely(() => notifyWorkshopRegistration({
      workshopId: input.workshopId ?? null, workshopTitle: input.workshopTitle,
      firstName: input.firstName, lastName: input.lastName, email: input.email, paid: false,
    }))
  }

  return { success: true, id: registration.id, duplicate: false }
}

// ── Workshop CRUD ─────────────────────────────────────────────────────────────

export type WorkshopRow = {
  id: string
  title: string
  slug: string
  description: string
  type: WorkshopType
  category: WorkshopCategory
  fee: number
  featured: boolean
  published: boolean
  date: Date | null
  startTime: string
  endTime:   string
  timezone:  string
  level: string
  facilitator:    string
  facilitators:   unknown | null
  medium:         string
  onlinePlatform: string | null
  onlineLink:     string | null
  venueAddress:   string | null
  venueCity:      string | null
  venueState:     string | null
  venueCountry:   string | null
  capacity: number | null
  registered: number
  coverImage: string | null
  instructorId: string | null
  createdAt: Date
  updatedAt: Date
  _count?: { registrations: number }
}

export type WorkshopInput = {
  title: string
  slug?: string
  description: string
  type?: WorkshopType
  category?: WorkshopCategory
  fee?: number
  featured?: boolean
  published?: boolean
  date?: string | null
  startTime?: string
  endTime?:   string
  timezone?:  string
  level?: string
  facilitator?:    string
  facilitators?:   unknown | null
  medium?:         string
  onlinePlatform?: string | null
  onlineLink?:     string | null
  venueAddress?:   string | null
  venueCity?:      string | null
  venueState?:     string | null
  venueCountry?:   string | null
  capacity?: number | null
  coverImage?: string | null
  instructorId?: string | null
}

export type WorkshopServiceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function getWorkshops(filters?: {
  type?: WorkshopType
  category?: WorkshopCategory
  published?: boolean
  featured?: boolean
  instructorId?: string
  /** Cap the number of rows (newest first). */
  take?: number
}): Promise<WorkshopRow[]> {
  return db.workshop.findMany({
    where: {
      ...(filters?.type         !== undefined && { type:         filters.type }),
      ...(filters?.category     !== undefined && { category:     filters.category }),
      ...(filters?.published    !== undefined && { published:    filters.published }),
      ...(filters?.featured     !== undefined && { featured:     filters.featured }),
      ...(filters?.instructorId !== undefined && { instructorId: filters.instructorId }),
    },
    include: { _count: { select: { registrations: true } } },
    orderBy: { createdAt: "desc" },
    ...(filters?.take !== undefined && { take: filters.take }),
  })
}

export async function getWorkshopById(id: string): Promise<WorkshopRow | null> {
  return db.workshop.findUnique({
    where: { id },
    include: { _count: { select: { registrations: true } } },
  })
}

export async function getWorkshopBySlug(slug: string): Promise<WorkshopRow | null> {
  return db.workshop.findUnique({
    where: { slug },
    include: { _count: { select: { registrations: true } } },
  })
}

export async function createWorkshop(
  input: WorkshopInput
): Promise<WorkshopServiceResult<WorkshopRow>> {
  const slug = input.slug ?? slugify(input.title)

  const existing = await db.workshop.findUnique({ where: { slug } })
  if (existing) {
    return { success: false, error: "A workshop with this slug already exists." }
  }

  const workshop = await db.workshop.create({
    data: {
      title:        input.title,
      slug,
      description:  input.description,
      type:         input.type        ?? "FREE",
      category:     input.category    ?? "WORKSHOP",
      fee:          input.fee         ?? 0,
      featured:     input.featured    ?? false,
      published:    input.published   ?? false,
      date:         input.date        ? new Date(input.date) : null,
      startTime:    input.startTime   ?? "",
      endTime:      input.endTime     ?? "",
      timezone:     input.timezone    ?? "UTC",
      level:        input.level       ?? "BEGINNER",
      facilitator:    input.facilitator  ?? "",
      facilitators:   (input.facilitators  ?? null) as never,
      medium:         input.medium        ?? "ONLINE",
      onlinePlatform: input.onlinePlatform ?? null,
      onlineLink:     input.onlineLink     ?? null,
      venueAddress:   input.venueAddress   ?? null,
      venueCity:      input.venueCity      ?? null,
      venueState:     input.venueState     ?? null,
      venueCountry:   input.venueCountry   ?? null,
      capacity:     input.capacity    ?? null,
      coverImage:   input.coverImage  ?? null,
      instructorId: input.instructorId ?? null,
    },
    include: { _count: { select: { registrations: true } } },
  })

  bumpWorkshopsPublicCache()

  return { success: true, data: workshop }
}

export async function updateWorkshop(
  id: string,
  input: Partial<WorkshopInput>
): Promise<WorkshopServiceResult<WorkshopRow>> {
  const existing = await db.workshop.findUnique({ where: { id } })
  if (!existing) return { success: false, error: "Workshop not found." }

  if (input.slug && input.slug !== existing.slug) {
    const conflict = await db.workshop.findUnique({ where: { slug: input.slug } })
    if (conflict) {
      return { success: false, error: "A workshop with this slug already exists." }
    }
  }

  const workshop = await db.workshop.update({
    where: { id },
    data: {
      ...(input.title       !== undefined && { title:       input.title }),
      ...(input.slug        !== undefined && { slug:        input.slug }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.type        !== undefined && { type:        input.type }),
      ...(input.category    !== undefined && { category:    input.category }),
      ...(input.fee         !== undefined && { fee:         input.fee }),
      ...(input.featured    !== undefined && { featured:    input.featured }),
      ...(input.published   !== undefined && { published:   input.published }),
      ...(input.date        !== undefined && { date:      input.date ? new Date(input.date) : null }),
      ...(input.startTime   !== undefined && { startTime: input.startTime }),
      ...(input.endTime     !== undefined && { endTime:   input.endTime }),
      ...(input.timezone    !== undefined && { timezone:  input.timezone }),
      ...(input.level       !== undefined && { level:       input.level }),
      ...(input.facilitator   !== undefined && { facilitator:    input.facilitator }),
      ...(input.facilitators  !== undefined && { facilitators:   input.facilitators  as never }),
      ...(input.medium        !== undefined && { medium:         input.medium }),
      ...(input.onlinePlatform !== undefined && { onlinePlatform: input.onlinePlatform }),
      ...(input.onlineLink    !== undefined && { onlineLink:     input.onlineLink }),
      ...(input.venueAddress  !== undefined && { venueAddress:   input.venueAddress }),
      ...(input.venueCity     !== undefined && { venueCity:      input.venueCity }),
      ...(input.venueState    !== undefined && { venueState:     input.venueState }),
      ...(input.venueCountry  !== undefined && { venueCountry:   input.venueCountry }),
      ...(input.capacity    !== undefined && { capacity:    input.capacity }),
      ...(input.coverImage   !== undefined && { coverImage:   input.coverImage }),
      ...(input.instructorId !== undefined && { instructorId: input.instructorId }),
    },
    include: { _count: { select: { registrations: true } } },
  })

  bumpWorkshopsPublicCache()

  return { success: true, data: workshop }
}

// ── Registrations ─────────────────────────────────────────────────────────────

export type RegistrationRow = {
  id:            string
  firstName:     string
  lastName:      string
  email:         string
  organisation:  string | null
  paymentMethod: WorkshopPaymentMethod | null
  status:        WorkshopRegistrationStatus
  fee:           number
  createdAt:     Date
  attendedAt:    Date | null
  certificate:   { number: string } | null
}

export async function getWorkshopRegistrations(workshopId: string): Promise<RegistrationRow[]> {
  return db.workshopRegistration.findMany({
    where: { workshopId },
    select: {
      id:            true,
      firstName:     true,
      lastName:      true,
      email:         true,
      organisation:  true,
      paymentMethod: true,
      status:        true,
      fee:           true,
      createdAt:     true,
      attendedAt:    true,
      certificate:   { select: { number: true } },
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function deleteWorkshop(id: string): Promise<WorkshopServiceResult<null>> {
  const existing = await db.workshop.findUnique({
    where: { id },
    include: { _count: { select: { registrations: true } } },
  })
  if (!existing) return { success: false, error: "Workshop not found." }
  if (existing._count.registrations > 0) {
    return {
      success: false,
      error: `Cannot delete: ${existing._count.registrations} registration(s) exist for this workshop.`,
    }
  }

  await db.workshop.delete({ where: { id } })
  bumpWorkshopsPublicCache()
  return { success: true, data: null }
}

// ── Confirmation email ────────────────────────────────────────────────────────

/** Email a registrant their booking details. Fire-and-forget: a mail failure
 *  is logged and never fails the registration. `isConfirmed` is false while a
 *  paid seat still waits for payment. */
type WorkshopEmailDetails = {
  category: string; level: string; startTime: string; endTime: string; facilitators: unknown; medium: string
  onlinePlatform: string | null; onlineLink: string | null
  venueAddress: string | null; venueCity: string | null; venueCountry: string | null
}

export function sendWorkshopConfirmation(
  registration: { email: string; firstName: string; workshopTitle: string; workshopDate: string; workshopTime: string; fee: number },
  workshop: WorkshopEmailDetails | null,
  isConfirmed: boolean,
): void {
  sendWorkshopConfirmationEmail(registration.email, {
    firstName:      registration.firstName,
    workshopTitle:  registration.workshopTitle,
    workshopDate:   registration.workshopDate,
    workshopTime:   registration.workshopTime,
    fee:            registration.fee,
    isConfirmed,
    category:       workshop?.category,
    level:          workshop?.level,
    duration:       computeDurationHours(workshop?.startTime, workshop?.endTime) ?? undefined,
    facilitators:   normalizeFacilitators(workshop?.facilitators).map(f => f.fullName),
    medium:         workshop?.medium,
    onlinePlatform: workshop?.onlinePlatform,
    onlineLink:     workshop?.onlineLink,
    venueAddress:   workshop?.venueAddress,
    venueCity:      workshop?.venueCity,
    venueCountry:   workshop?.venueCountry,
  }).catch(err => console.error("[workshop confirmation email]", err))
}
