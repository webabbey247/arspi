import { z } from "zod"
import * as yup from "yup"

/** The one password policy. The API routes check it with `newPasswordSchema`
 *  and the forms with `newPasswordField`, so a form never accepts a password
 *  the server will reject, or rejects one the server would accept. */
const MIN_LENGTH = 8
const RULES = [
  { pattern: /[A-Z]/, message: "Must contain an uppercase letter" },
  { pattern: /[0-9]/, message: "Must contain a number" },
  { pattern: /[^A-Za-z0-9]/, message: "Must contain a special character" },
] as const
const MIN_MESSAGE = `Must be at least ${MIN_LENGTH} characters`

/** Server side (zod). */
export const newPasswordSchema = RULES.reduce(
  (schema, rule) => schema.regex(rule.pattern, rule.message),
  z.string({ error: "Password is required" }).min(MIN_LENGTH, MIN_MESSAGE),
)

/** Client side (yup, used by react-hook-form). */
export function newPasswordField(requiredMessage = "Password is required") {
  return RULES.reduce(
    (schema, rule) => schema.matches(rule.pattern, rule.message),
    yup.string().min(MIN_LENGTH, MIN_MESSAGE),
  ).required(requiredMessage)
}
