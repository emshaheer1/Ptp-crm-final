import { z } from "zod";

export const usernameSchema = z
  .string()
  .min(2, "Username must be at least 2 characters")
  .max(32, "Username must be at most 32 characters")
  .regex(/^[a-z0-9._-]+$/, "Use lowercase letters, numbers, dots, hyphens, or underscores");

export function normalizeUsername(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}
