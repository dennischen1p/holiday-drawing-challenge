// All game rules live here. Routes call these functions.
import { BONUSLY_AMOUNT, BONUSLY_HASHTAG, DEFAULT_PROMPT, GAME_TITLE } from "./config";
import { query } from "./db";
import { hasBlob } from "./env";
import { deleteBlobs } from "./blob";
import { imageLink } from "./sign";
import { emailUsername } from "./text";
import type {
  AdminEntry,
  AdminStatus,
  AdminWinner,
  GalleryItem,
  LeaderboardEntry,
  MySubmission,
  Phase,
  PublicState,
  WinnerInfo,
} from "./types";

export interface GameRow {
  id: number;
  phase: Phase;
  prompt: string;
  winner_submission_id: number | null;
  bonusly_sent: boolean;
  closed_at: string | Date | null;
}

export interface SubmissionRow {
  id: number;
  email: string;
  name: string;
  title: string;
  image_url: string;
  blob_pathname: string;
  created_at: string | Date;
  votes: number;
}

const GAME_COLUMNS = "id, phase, prompt, winner_submission_id, bonusly_sent, closed_at";

function toTime(value: string | Date | null | undefined): number {
  if (!value) return 0;
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(t) ? t : 0;
}

function toIso(value: string | Date | null | undefined): string {
  const t = toTime(value);
  return t ? new Date(t).toISOString() : "";
}

/** Read the single game row, creating it the first time. */
export async function getGame(): Promise<GameRow> {
  const existing = await query<GameRow>(`SELECT ${GAME_COLUMNS} FROM game WHERE id = 1`);
  const row =
    existing[0] ??
    (
      await query<GameRow>(
        `INSERT INTO game (id, phase, prompt, bonusly_sent)
         VALUES (1, 'submitting', $1, FALSE)
         ON CONFLICT (id) DO UPDATE SET id = game.id
         RETURNING ${GAME_COLUMNS}`,
        [DEFAULT_PROMPT],
      )
    )[0];
  if (!row) throw new Error("Could not create the game row.");
  return {
    ...row,
    id: Number(row.id),
    prompt: row.prompt && row.prompt.trim() ? row.prompt : DEFAULT_PROMPT,
    winner_submission_id: row.winner_submission_id == null ? null : Number(row.winner_submission_id),
    bonusly_sent: Boolean(row.bonusly_sent),
  };
}

export async function listSubmissions(): Promise<SubmissionRow[]> {
  const rows = await query<SubmissionRow>(
    `SELECT s.id, s.email, s.name, s.title, s.image_url, s.blob_pathname, s.created_at,
            COUNT(v.voter_email)::int AS votes
       FROM submissions s
       LEFT JOIN votes v ON v.submission_id = s.id
      GROUP BY s.id
      ORDER BY s.created_at ASC, s.id ASC`,
  );
  return rows.map((r) => ({ ...r, id: Number(r.id), votes: Number(r.votes) || 0 }));
}

/** Small stable hash (FNV-1a) used for the shuffled gallery order. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Stable shuffled order: hash of game id + submission id. Returns id -> "Drawing N". */
function drawingNumbers(subs: SubmissionRow[], gameId: number): Map<number, number> {
  const shuffled = [...subs].sort((a, b) => {
    const diff = hash(`${gameId}:${a.id}`) - hash(`${gameId}:${b.id}`);
    return diff !== 0 ? diff : a.id - b.id;
  });
  return new Map(shuffled.map((s, i) => [s.id, i + 1]));
}

/** Most votes first. Ties go to the earliest submission. */
function ranked(subs: SubmissionRow[]): SubmissionRow[] {
  return [...subs].sort(
    (a, b) =>
      b.votes - a.votes || toTime(a.created_at) - toTime(b.created_at) || a.id - b.id,
  );
}

export function pickWinner(subs: SubmissionRow[]): SubmissionRow | null {
  return ranked(subs)[0] ?? null;
}

export function bonuslyMessage(email: string, title: string): string {
  return `+${BONUSLY_AMOUNT} @${emailUsername(email)} for winning the ${GAME_TITLE} with "${title || "Untitled"}" ${BONUSLY_HASHTAG}`;
}

export async function registerPlayer(email: string, name: string): Promise<void> {
  await query(
    `INSERT INTO players (email, name, last_seen) VALUES ($1, $2, NOW())
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, last_seen = NOW()`,
    [email, name],
  );
}

/** What a player is allowed to see. Other drawings are only included once submissions close. */
export async function getPublicState(email: string): Promise<PublicState> {
  const [game, mineRows, voteRows] = await Promise.all([
    getGame(),
    email
      ? query<{ id: number; image_url: string; title: string; created_at: string | Date }>(
          `SELECT id, image_url, title, created_at FROM submissions WHERE email = $1`,
          [email],
        )
      : Promise.resolve([]),
    email
      ? query<{ submission_id: number }>(
          `SELECT submission_id FROM votes WHERE voter_email = $1`,
          [email],
        )
      : Promise.resolve([]),
  ]);

  const mine = mineRows[0];
  const mySubmission: MySubmission | null = mine
    ? { id: Number(mine.id), imageUrl: imageLink(Number(mine.id)), title: mine.title, createdAt: toIso(mine.created_at) }
    : null;
  const myVote = voteRows[0] ? Number(voteRows[0].submission_id) : null;

  const state: PublicState = {
    ok: true,
    phase: game.phase,
    prompt: game.prompt,
    blobReady: hasBlob(),
    submissionCount: 0,
    mySubmission,
    myVote,
    gallery: [],
    leaderboard: [],
    winner: null,
  };

  if (game.phase === "submitting") {
    const countRows = await query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM submissions`);
    state.submissionCount = Number(countRows[0]?.n) || 0;
    return state;
  }

  const subs = await listSubmissions();
  const numbers = drawingNumbers(subs, game.id);
  const revealed = game.phase === "closed";
  state.submissionCount = subs.length;

  const toItem = (s: SubmissionRow): GalleryItem => ({
    id: s.id,
    number: numbers.get(s.id) ?? 0,
    imageUrl: imageLink(s.id),
    title: s.title,
    isMine: s.email === email,
    name: revealed ? s.name : null,
    votes: revealed ? s.votes : null,
  });

  state.gallery = revealed
    ? ranked(subs).map(toItem)
    : subs.map(toItem).sort((a, b) => a.number - b.number);

  state.leaderboard = ranked(subs).map(
    (s): LeaderboardEntry => ({
      id: s.id,
      number: numbers.get(s.id) ?? 0,
      votes: s.votes,
      title: s.title,
      isMine: s.email === email,
      name: revealed ? s.name : null,
    }),
  );

  if (revealed && game.winner_submission_id != null) {
    const w = subs.find((s) => s.id === game.winner_submission_id);
    if (w) {
      const winner: WinnerInfo = {
        id: w.id,
        number: numbers.get(w.id) ?? 0,
        imageUrl: imageLink(w.id),
        title: w.title,
        name: w.name,
        votes: w.votes,
      };
      state.winner = winner;
    }
  }
  return state;
}

export async function getAdminStatus(): Promise<AdminStatus> {
  const [game, subs, counts] = await Promise.all([
    getGame(),
    listSubmissions(),
    query<{ players: number; votes: number }>(
      `SELECT (SELECT COUNT(*)::int FROM players) AS players,
              (SELECT COUNT(*)::int FROM votes) AS votes`,
    ),
  ]);
  const numbers = game.phase === "submitting" ? null : drawingNumbers(subs, game.id);

  const entries: AdminEntry[] = [...subs]
    .sort((a, b) => toTime(b.created_at) - toTime(a.created_at) || b.id - a.id)
    .map((s) => ({
      id: s.id,
      number: numbers?.get(s.id) ?? null,
      name: s.name,
      email: s.email,
      title: s.title,
      imageUrl: imageLink(s.id),
      votes: s.votes,
      createdAt: toIso(s.created_at),
    }));

  let winner: AdminWinner | null = null;
  if (game.phase === "closed" && game.winner_submission_id != null) {
    const w = subs.find((s) => s.id === game.winner_submission_id);
    if (w) {
      winner = {
        id: w.id,
        name: w.name,
        email: w.email,
        title: w.title,
        votes: w.votes,
        imageUrl: imageLink(w.id),
        bonuslySent: game.bonusly_sent,
        bonuslyMessage: bonuslyMessage(w.email, w.title),
      };
    }
  }

  // Count signed-in players, plus anyone who submitted or voted (in case they were not recorded).
  const players = Math.max(Number(counts[0]?.players) || 0, subs.length);

  return {
    ok: true,
    phase: game.phase,
    prompt: game.prompt,
    blobReady: hasBlob(),
    players,
    submissions: subs.length,
    votes: Number(counts[0]?.votes) || 0,
    winner,
    entries,
  };
}

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function setPrompt(prompt: string): Promise<ActionResult> {
  if (!prompt) return { ok: false, error: "The prompt can't be empty." };
  await getGame();
  await query(`UPDATE game SET prompt = $1 WHERE id = 1`, [prompt]);
  return { ok: true };
}

export async function closeSubmissions(): Promise<ActionResult> {
  await getGame();
  const rows = await query(
    `UPDATE game SET phase = 'voting' WHERE id = 1 AND phase = 'submitting' RETURNING id`,
  );
  return rows.length ? { ok: true } : { ok: false, error: "Submissions are already closed." };
}

export async function closeVoting(): Promise<ActionResult> {
  const game = await getGame();
  if (game.phase !== "voting") {
    return {
      ok: false,
      error: game.phase === "submitting" ? "Close submissions first." : "Voting is already closed.",
    };
  }
  const winner = pickWinner(await listSubmissions());
  const rows = await query(
    `UPDATE game
        SET phase = 'closed', winner_submission_id = $1, bonusly_sent = FALSE, closed_at = NOW()
      WHERE id = 1 AND phase = 'voting'
      RETURNING id`,
    [winner ? winner.id : null],
  );
  return rows.length ? { ok: true } : { ok: false, error: "Voting is already closed." };
}

export async function setBonuslySent(sent: boolean): Promise<ActionResult> {
  await getGame();
  await query(`UPDATE game SET bonusly_sent = $1 WHERE id = 1`, [sent]);
  return { ok: true };
}

export async function removeSubmission(id: number): Promise<ActionResult> {
  const game = await getGame();
  const rows = await query<{ id: number; image_url: string }>(
    `DELETE FROM submissions WHERE id = $1 RETURNING id, image_url`,
    [id],
  );
  const removed = rows[0];
  if (!removed) return { ok: false, error: "That drawing was already removed." };
  await deleteBlobs([removed.image_url]);

  // If the winner was removed after voting closed, crown the next drawing.
  if (game.phase === "closed" && game.winner_submission_id === Number(removed.id)) {
    const next = pickWinner(await listSubmissions());
    await query(
      `UPDATE game SET winner_submission_id = $1, bonusly_sent = FALSE WHERE id = 1`,
      [next ? next.id : null],
    );
  }
  return { ok: true };
}

/** Delete every submission, vote and image, and reopen submissions. The prompt is kept. */
export async function resetGame(): Promise<ActionResult> {
  await getGame();
  const images = await query<{ image_url: string }>(`SELECT image_url FROM submissions`);
  await query(
    `UPDATE game
        SET phase = 'submitting', winner_submission_id = NULL, bonusly_sent = FALSE, closed_at = NULL
      WHERE id = 1`,
  );
  await query(`DELETE FROM votes`);
  await query(`DELETE FROM submissions`);
  await query(`DELETE FROM players`);
  await deleteBlobs(images.map((r) => r.image_url));
  return { ok: true };
}
