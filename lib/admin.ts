import { createHash, timingSafeEqual } from "crypto";

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_KEY);
}

/** Timing-safe check of the organizer key. Both sides are hashed so lengths always match. */
export function checkAdminKey(provided: unknown): boolean {
  const expected = process.env.ADMIN_KEY;
  if (!expected || typeof provided !== "string" || provided.length === 0) return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}
