import { unstable_noStore as noStore } from "next/cache";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { deleteBlobs, sniffImageType, uploadDrawing } from "@/lib/blob";
import { query } from "@/lib/db";
import { hasBlob, hasDatabase } from "@/lib/env";
import { getGame, registerPlayer } from "@/lib/game";
import { imageLink } from "@/lib/sign";
import { configErrorJson, errorJson, handleRouteError, json } from "@/lib/http";
import { cleanName, cleanTitle, isAllowedEmail, normalizeEmail } from "@/lib/text";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;
export const runtime = "nodejs";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: Request) {
  noStore();
  const missing: string[] = [];
  if (!hasDatabase()) missing.push("DATABASE_URL");
  if (!hasBlob()) missing.push("BLOB");
  if (missing.length) return configErrorJson(missing);

  try {
    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > MAX_UPLOAD_BYTES + 64 * 1024) {
      return errorJson("That image is larger than 4 MB. Please use a smaller image.", 413);
    }

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return errorJson("The upload could not be read. Please try again with a smaller image.", 400);
    }

    const email = normalizeEmail(form.get("email"));
    if (!isAllowedEmail(email)) {
      return errorJson("Please sign in with your @agilebits.com email.", 403);
    }
    const name = cleanName(form.get("name"));
    if (!name) return errorJson("Please sign in with your name.", 400);
    const title = cleanTitle(form.get("title"));

    const file = form.get("file");
    if (!file || typeof file === "string") return errorJson("Please choose an image.", 400);
    if (file.size === 0) return errorJson("That image is empty.", 400);
    if (file.size > MAX_UPLOAD_BYTES) {
      return errorJson("That image is larger than 4 MB. Please use a smaller image.", 413);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return errorJson("Only PNG, JPG or WEBP images can be uploaded.", 415);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const realType = sniffImageType(bytes);
    if (!realType) return errorJson("That file does not look like a PNG, JPG or WEBP image.", 415);

    const game = await getGame();
    if (game.phase !== "submitting") {
      return errorJson("Submissions are closed.", 409);
    }
    const existing = await query(`SELECT id FROM submissions WHERE email = $1`, [email]);
    if (existing.length) {
      return errorJson("You already submitted a drawing. Submissions are final.", 409);
    }

    const blob = await uploadDrawing(email, bytes, realType);

    // The UNIQUE(email) constraint is the real guard against double submissions.
    const inserted = await query<{ id: number; image_url: string; title: string; created_at: string | Date }>(
      `INSERT INTO submissions (email, name, title, image_url, blob_pathname, image_access)
       SELECT $1::text, $2::text, $3::text, $4::text, $5::text, $6::text
        WHERE EXISTS (SELECT 1 FROM game WHERE id = 1 AND phase = 'submitting')
       ON CONFLICT (email) DO NOTHING
       RETURNING id, image_url, title, created_at`,
      [email, name, title, blob.url, blob.pathname, blob.access],
    );

    const row = inserted[0];
    if (!row) {
      await deleteBlobs([blob.url]);
      const again = await getGame();
      return again.phase !== "submitting"
        ? errorJson("Submissions are closed.", 409)
        : errorJson("You already submitted a drawing. Submissions are final.", 409);
    }

    await registerPlayer(email, name);

    return json({
      ok: true,
      submission: {
        id: Number(row.id),
        imageUrl: imageLink(Number(row.id)),
        title: row.title,
        createdAt: new Date(row.created_at).toISOString(),
      },
    });
  } catch (err) {
    return handleRouteError(err, "The upload failed. Please try again.");
  }
}
