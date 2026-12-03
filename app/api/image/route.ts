import { unstable_noStore as noStore } from "next/cache";
import { readDrawing, type BlobAccess } from "@/lib/blob";
import { query } from "@/lib/db";
import { hasBlob, hasDatabase } from "@/lib/env";
import { toId } from "@/lib/http";
import { verifyImageSignature } from "@/lib/sign";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;
export const runtime = "nodejs";

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: Request) {
  noStore();
  if (!hasDatabase() || !hasBlob()) return notFound();
  try {
    const url = new URL(req.url);
    const id = toId(url.searchParams.get("id"));
    if (!id || !verifyImageSignature(id, url.searchParams.get("t"))) return notFound();

    const rows = await query<{ image_url: string; image_access: string | null }>(
      `SELECT image_url, image_access FROM submissions WHERE id = $1`,
      [id],
    );
    const row = rows[0];
    if (!row) return notFound();

    const access: BlobAccess = row.image_access === "private" ? "private" : "public";
    const etag = req.headers.get("if-none-match") ?? undefined;
    const result = await readDrawing(row.image_url, access, etag);
    if (!result) return notFound();

    const headers: Record<string, string> = {
      "Cache-Control": "private, no-cache",
      ETag: result.blob.etag,
    };
    if (result.statusCode === 304) return new Response(null, { status: 304, headers });
    if (result.statusCode !== 200 || !result.stream) return notFound();

    headers["Content-Type"] = result.blob.contentType ?? "image/jpeg";
    headers["X-Content-Type-Options"] = "nosniff";
    return new Response(result.stream, { status: 200, headers });
  } catch (err) {
    console.error("Could not load image", err);
    return new Response("Image unavailable", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
