import { unstable_noStore as noStore } from "next/cache";
import { checkAdminKey, isAdminConfigured } from "@/lib/admin";
import { hasDatabase } from "@/lib/env";
import {
  closeSubmissions,
  closeVoting,
  getAdminStatus,
  removeSubmission,
  resetGame,
  setBonuslySent,
  setPrompt,
  type ActionResult,
} from "@/lib/game";
import { configErrorJson, errorJson, handleRouteError, json, readJson, toId } from "@/lib/http";
import { cleanPrompt } from "@/lib/text";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(req: Request) {
  noStore();
  if (!isAdminConfigured()) return configErrorJson(["ADMIN_KEY"]);
  if (!checkAdminKey(req.headers.get("x-admin-key"))) {
    return errorJson("That organizer key is not correct.", 401);
  }
  if (!hasDatabase()) return configErrorJson(["DATABASE_URL"]);

  try {
    const body = await readJson(req);
    const action = typeof body.action === "string" ? body.action : "status";
    let result: ActionResult = { ok: true };

    switch (action) {
      case "status":
        break;
      case "setPrompt":
        result = await setPrompt(cleanPrompt(body.prompt));
        break;
      case "closeSubmissions":
        result = await closeSubmissions();
        break;
      case "closeVoting":
        result = await closeVoting();
        break;
      case "reset":
        result = await resetGame();
        break;
      case "markSent":
        result = await setBonuslySent(body.sent !== false);
        break;
      case "remove": {
        const id = toId(body.submissionId);
        result = id ? await removeSubmission(id) : { ok: false, error: "Missing drawing id." };
        break;
      }
      default:
        return errorJson("Unknown action.", 400);
    }

    if (!result.ok) return errorJson(result.error, 409);
    return json(await getAdminStatus());
  } catch (err) {
    return handleRouteError(err, "That did not work. Please try again.");
  }
}
