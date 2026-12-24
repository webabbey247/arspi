import { z } from "zod"

/** Admin create / update payloads for /api/global-offices. */
export const officeCreateSchema = z.object({
  city:           z.string().min(1).max(100),
  country:        z.string().min(1).max(100),
  region:         z.enum(["AFRICA", "AMERICAS", "ASIA", "EUROPE", "OCEANIA", "MIDDLE_EAST"]).optional(),
  addressLine1:   z.string().min(1).max(255),
  addressLine2:   z.string().nullable().optional(),
  postalCode:     z.string().nullable().optional(),
  phone:          z.string().nullable().optional(),
  email:          z.string().email().nullable().optional(),
  secondaryEmail: z.string().email("Secondary email must be a valid email").nullable().optional(),
  mapUrl:         z.string().url().nullable().optional(),
  coverImage:     z.string().nullable().optional(),
  displayOrder:   z.number().int().min(0).optional(),
  active:         z.boolean().optional(),
  isMain:         z.boolean().optional(),
})

/** Same fields, each optional: only what is sent changes. */
export const officeUpdateSchema = officeCreateSchema.partial()
