import { unstable_noStore as noStore } from "next/cache";
import { query } from "@/lib/db";
import { hasDatabase } from "@/lib/env";
import { getGame } from "@/lib/game";
import { configErrorJson, errorJson, handleRouteError, json, readJson, toId } from "@/lib/http";
import { isAllowedEmail, normalizeEmail } from "@/lib/text";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;
export const runtime = "nodejs";

export async function POST(req: Request) {
  noStore();
  if (!hasDatabase()) return configErrorJson(["DATABASE_URL"]);
  try {
    const body = await readJson(req);
    const email = normalizeEmail(body.email);
    if (!isAllowedEmail(email)) {
      return errorJson("Please sign in with your @agilebits.com email.", 403);
    }
    const submissionId = toId(body.submissionId);
    if (!submissionId) return errorJson("Please pick a drawing.", 400);

    const game = await getGame();
    if (game.phase !== "voting") {
      return errorJson(game.phase === "submitting" ? "Voting has not started yet." : "Voting is closed.", 409);
    }

    const target = await query<{ email: string }>(
      `SELECT email FROM submissions WHERE id = $1`,
      [submissionId],
    );
    if (!target[0]) return errorJson("That drawing no longer exists.", 404);
    if (normalizeEmail(target[0].email) === email) {
      return errorJson("You can't vote for your own drawing.", 403);
    }

    // One vote per person (voter_email is the primary key). Voting again moves the vote.
    const rows = await query<{ submission_id: number }>(
      `INSERT INTO votes (voter_email, submission_id, created_at)
       SELECT $1::text, s.id, NOW()
         FROM submissions s
         JOIN game g ON g.id = 1 AND g.phase = 'voting'
        WHERE s.id = $2 AND s.email <> $1::text
       ON CONFLICT (voter_email)
       DO UPDATE SET submission_id = EXCLUDED.submission_id, created_at = NOW()
       RETURNING submission_id`,
      [email, submissionId],
    );
    if (!rows[0]) return errorJson("Your vote could not be saved. Voting may have closed.", 409);

    return json({ ok: true, myVote: Number(rows[0].submission_id) });
  } catch (err) {
    return handleRouteError(err, "Your vote could not be saved. Please try again.");
  }
}
