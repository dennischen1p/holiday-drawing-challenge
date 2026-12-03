import type { LeaderboardEntry, Phase } from "@/lib/types";

interface Props {
  phase: Phase;
  entries: LeaderboardEntry[];
  myVote: number | null;
}

export default function Leaderboard({ phase, entries, myVote }: Props) {
  const revealed = phase === "closed";
  return (
    <section className="card leaderboard" aria-labelledby="leaderboard-heading">
      <p className="eyebrow">{revealed ? "Final results" : "Live"}</p>
      <h2 id="leaderboard-heading" className="section-title">Leaderboard</h2>
      {!revealed && <p className="muted small">Artists are revealed when voting closes.</p>}
      {entries.length === 0 ? (
        <p className="muted">No drawings yet.</p>
      ) : (
        <ol className="board">
          {entries.map((entry, index) => (
            <li key={entry.id} className={`board-row${index === 0 && revealed ? " board-row-first" : ""}`}>
              <span className="board-rank">{index + 1}</span>
              <span className="board-main">
                <span className="board-name">
                  {revealed ? entry.name : `Drawing ${entry.number}`}
                  {entry.isMine && <span className="badge badge-mine">Yours</span>}
                  {myVote === entry.id && <span className="badge badge-vote">Your vote</span>}
                </span>
                <span className="board-sub">
                  {revealed ? `Drawing ${entry.number}` : ""}
                  {revealed && entry.title ? " \u00b7 " : ""}
                  {entry.title}
                </span>
              </span>
              <span className="board-votes" aria-label={`${entry.votes} votes`}>
                {entry.votes}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
