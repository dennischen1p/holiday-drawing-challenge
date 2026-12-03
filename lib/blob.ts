import { del, put } from "@vercel/blob";
import { requireBlob } from "./env";

export type ImageType = "image/jpeg" | "image/png" | "image/webp";

const EXTENSIONS: Record<ImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Detect the real image type from the first bytes of the file. */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export async function uploadDrawing(
  email: string,
  bytes: Uint8Array,
  type: ImageType,
): Promise<{ url: string; pathname: string }> {
  requireBlob();
  const base = email.split("@")[0].replace(/[^a-z0-9-]/g, "-").slice(0, 40) || "player";
  const blob = await put(`drawings/${base}.${EXTENSIONS[type]}`, Buffer.from(bytes), {
    access: "public",
    addRandomSuffix: true,
    contentType: type,
  });
  return { url: blob.url, pathname: blob.pathname };
}

/** Delete uploaded images. Failures are logged but never block the game. */
export async function deleteBlobs(urls: string[]): Promise<void> {
  const list = urls.filter((u) => typeof u === "string" && u.length > 0);
  if (list.length === 0 || !process.env.BLOB_READ_WRITE_TOKEN) return;
  for (let i = 0; i < list.length; i += 100) {
    try {
      await del(list.slice(i, i + 100));
    } catch (err) {
      console.error("Could not delete blob files", err);
    }
  }
}
