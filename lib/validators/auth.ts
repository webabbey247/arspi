import { z } from "zod"
import { newPasswordSchema } from "@/lib/validators/password"

export const loginSchema = z.object({
  email:      z.string({ error: "Email is required" }).check(z.email("Invalid email address")).toLowerCase(),
  password:   z.string({ error: "Password is required" }).min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(false),
})


export const forgotPasswordSchema = z.object({
  email: z.string({ error: "Email is required" }).check(z.email("Invalid email address")).toLowerCase(),
})

export const resetPasswordSchema = z.object({
  token:    z.string({ error: "Token is required" }).min(1),
  password: newPasswordSchema,
})

