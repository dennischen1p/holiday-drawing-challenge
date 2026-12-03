import { ConfigError } from "./db";

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Blob is ready when Vercel connected a store. New connections use OIDC and add
 * BLOB_STORE_ID; older ones (or the optional checkbox) add BLOB_READ_WRITE_TOKEN.
 */
export function hasBlob(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export function configMessage(missing: string[]): string {
  const parts: string[] = [];
  if (missing.includes("DATABASE_URL")) {
    parts.push("The database is not connected. Connect Neon in Vercel (Storage tab), then redeploy. See README.");
  }
  if (missing.includes("BLOB")) {
    parts.push("Image storage is not connected. Connect Blob in Vercel (Storage tab), then redeploy. See README.");
  }
  if (missing.includes("ADMIN_KEY")) {
    parts.push("The organizer key is not set. Add ADMIN_KEY in Vercel (Settings, Environment Variables), then redeploy. See README.");
  }
  return parts.join(" ");
}

export function requireBlob(): void {
  if (!hasBlob()) throw new ConfigError(["BLOB"]);
}
