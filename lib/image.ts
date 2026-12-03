// Browser-only helper: shrink a photo with a canvas before uploading,
// so it always stays under Vercel's 4.5 MB request limit.
import { JPEG_QUALITY, MAX_IMAGE_DIMENSION, MAX_UPLOAD_BYTES } from "./config";

export const ACCEPTED_IMAGE_TYPES =
  "image/png,image/jpeg,image/webp,image/heic,image/heif,.png,.jpg,.jpeg,.webp,.heic,.heif";

export function isHeic(file: File): boolean {
  return /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

export function looksLikeImage(file: File): boolean {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|hei[cf])$/i.test(file.name);
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

function loadWithImageElement(file: File): Promise<Decoded> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.addEventListener("load", () =>
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        cleanup: () => URL.revokeObjectURL(url),
      }),
    );
    img.addEventListener("error", () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode-failed"));
    });
    img.src = url;
  });
}

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to an <img> element below (Safari reads HEIC this way).
    }
  }
  return loadWithImageElement(file);
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("encode-failed"))),
      "image/jpeg",
      quality,
    );
  });
}

/** Resize to at most 1600px on the longest side and convert to JPEG. */
export async function prepareImage(file: File): Promise<Blob> {
  let decoded: Decoded;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error(
      isHeic(file)
        ? "This browser can't open HEIC photos. Try Safari, or save the photo as JPG or PNG first (a screenshot works too)."
        : "That image could not be opened. Please try a PNG or JPG.",
    );
  }

  try {
    let { width, height } = decoded;
    if (!width || !height) throw new Error("That image could not be opened. Please try a PNG or JPG.");

    let maxSide = MAX_IMAGE_DIMENSION;
    let quality = JPEG_QUALITY;
    // Leave room for the rest of the upload request.
    const target = MAX_UPLOAD_BYTES - 200 * 1024;

    for (let attempt = 0; attempt < 5; attempt++) {
      const scale = Math.min(1, maxSide / Math.max(width, height));
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Your browser could not process the image.");
      // White background so transparent PNGs do not turn black.
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(decoded.source, 0, 0, w, h);
      const blob = await canvasToJpeg(canvas, quality);
      if (blob.size <= target) return blob;
      maxSide = Math.round(maxSide * 0.8);
      quality = Math.max(0.6, quality - 0.08);
      width = decoded.width;
      height = decoded.height;
    }
    throw new Error("That image is too large even after resizing. Please try a smaller image.");
  } finally {
    decoded.cleanup();
  }
}
