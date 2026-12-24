import { z } from "zod"
import { STORY_EXCERPT_MAX } from "@/lib/project-story"

/** Admin create / update payloads for /api/projects. */

const personSchema = z.object({
  imageUrl: z.string().nullable().optional(),
  name:     z.string().min(1, "Name is required"),
  role:     z.string().nullable().optional(),
})

const storySection = (label: string) => z.string().min(10, `${label} must be at least 10 characters`)
/** Empty string is stored as null, so the card falls back to the full section. */
const storyExcerpt = z.string().trim().max(STORY_EXCERPT_MAX)
  .transform(v => v || null).nullable().optional()

export const projectCreateSchema = z.object({
  title:        z.string().min(3).max(255),
  slug:         z.string().min(2).max(255)
    .check(z.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase with hyphens only"))
    .optional(),
  excerpt:      z.string().min(10),
  challenge:    storySection("The challenge"),
  approach:     storySection("What we did"),
  outcome:      storySection("Outcome"),
  challengeExcerpt: storyExcerpt,
  approachExcerpt:  storyExcerpt,
  outcomeExcerpt:   storyExcerpt,
  coverImage:   z.string().nullable().optional(),
  status:       z.enum(["COMPLETE", "ACTIVE"]).optional(),
  client:       z.string().min(1),
  clientLogo:   z.string().nullable().optional(),
  startDate:    z.string().nullable().optional(),
  endDate:      z.string().nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
  showOnConsulting: z.boolean().optional(),
  divisionId:   z.string().nullable().optional(),
  departmentId: z.string().nullable().optional(),
  serviceIds:   z.array(z.string()).optional(),
  investigators: z.array(personSchema).min(1, "At least one project investigator is required"),
  members:       z.array(personSchema).optional(),
})

/** Same fields, each optional: only what is sent changes. */
export const projectUpdateSchema = projectCreateSchema.partial()
