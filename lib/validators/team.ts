import { z } from "zod"

export const teamMemberSchema = z.object({
  name:         z.string().min(2).max(255),
  position:     z.string().min(1).max(255),
  categoryId:   z.string().min(1, "Choose a category."),
  coverImage:   z.string().nullable().optional(),
  description:  z.string().nullable().optional(),
  displayOrder: z.number().int().optional(),
})

export const teamCategorySchema = z.object({
  name:         z.string().trim().min(1, "Name is required.").max(120),
  displayOrder: z.number().int().default(0),
})
