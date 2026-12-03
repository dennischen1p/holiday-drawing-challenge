import { unstable_noStore as noStore } from "next/cache";
import { hasDatabase } from "@/lib/env";
import { getPublicState, registerPlayer } from "@/lib/game";
import { configErrorJson, handleRouteError, json } from "@/lib/http";
import { cleanName, isAllowedEmail, normalizeEmail } from "@/lib/text";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(req: Request) {
  noStore();
  if (!hasDatabase()) return configErrorJson(["DATABASE_URL"]);
  try {
    const url = new URL(req.url);
    const rawEmail = normalizeEmail(url.searchParams.get("email"));
    const email = isAllowedEmail(rawEmail) ? rawEmail : "";
    const name = cleanName(url.searchParams.get("name"));
    if (email && name && url.searchParams.get("join") === "1") {
      await registerPlayer(email, name);
    }
    return json(await getPublicState(email));
  } catch (err) {
    return handleRouteError(err, "Could not load the game. Please try again.");
  }
}
