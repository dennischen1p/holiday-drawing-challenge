// Images are served through /api/image with a signature, so a link only works
// if the server handed it out (for example, nobody gets gallery links before voting).
import { createHash, createHmac, timingSafeEqual } from "crypto";

function secret(): string {
  const base = process.env.ADMIN_KEY || process.env.DATABASE_URL || "holiday-drawing-challenge";
  return createHash("sha256").update(`image-links:${base}`).digest("hex");
}

function signature(id: number): string {
  return createHmac("sha256", secret()).update(`img:${id}`).digest("base64url").slice(0, 32);
}

export function imageLink(id: number): string {
  return `/api/image?id=${id}&t=${signature(id)}`;
}

export function verifyImageSignature(id: number, provided: unknown): boolean {
  if (typeof provided !== "string" || provided.length === 0) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(signature(id)).digest();
  return timingSafeEqual(a, b);
}
