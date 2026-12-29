import bcrypt from "bcryptjs";
import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 10;
export const BCRYPT_COST = 12;

export const passwordSchema = z
  .string()
  .min(
    MIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
  )
  .max(128, "Password is too long");

export async function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_COST);
}
