import "server-only"
import bcrypt from "bcryptjs"

/** bcrypt work factor for every stored password. */
const COST = 12

export const hashPassword   = (plain: string) => bcrypt.hash(plain, COST)
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash)
