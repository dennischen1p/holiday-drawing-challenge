"use client";
/* eslint-disable @next/next/no-img-element */

import type { GalleryItem } from "@/lib/types";

interface Props {
  mode: "voting" | "results";
  items: GalleryItem[];
  myVote: number | null;
  pendingVote: number | null;
  winnerId: number | null;
  onVote: (id: number) => void;
  onOpen: (item: GalleryItem) => void;
}

function votesLabel(n: number): string {
  return n === 1 ? "1 vote" : `${n} votes`;
}

export default function Gallery({ mode, items, myVote, pendingVote, winnerId, onVote, onOpen }: Props) {
  if (items.length === 0) {
    return (
      <div className="empty">
        <p>No drawings were submitted.</p>
      </div>
    );
  }

  return (
    <ul className="gallery">
      {items.map((item, index) => {
        const label = `Drawing ${item.number}`;
        const voted = myVote === item.id;
        const isWinner = mode === "results" && winnerId === item.id;
        return (
          <li
            key={item.id}
            className={`tile${voted ? " tile-voted" : ""}${item.isMine ? " tile-mine" : ""}${isWinner ? " tile-winner" : ""}`}
          >
            <button type="button" className="tile-image" onClick={() => onOpen(item)} aria-label={`Open ${label} larger`}>
              <img src={item.imageUrl} alt={item.title ? `${label}: ${item.title}` : label} loading="lazy" />
            </button>
            <div className="tile-body">
              <div className="tile-head">
                <span className="tile-label">
                  {mode === "results" ? `#${index + 1} ` : ""}
                  {label}
                </span>
                {item.isMine && <span className="badge badge-mine">Yours</span>}
                {isWinner && <span className="badge badge-winner">Winner</span>}
              </div>
              {item.title && <p className="tile-title">{item.title}</p>}
              {mode === "results" ? (
                <p className="tile-meta">
                  <strong>{item.name}</strong> &middot; {votesLabel(item.votes ?? 0)}
                </p>
              ) : item.isMine ? (
                <p className="tile-meta muted">You can&apos;t vote for your own drawing.</p>
              ) : (
                <button
                  type="button"
                  className={`btn ${voted ? "btn-voted" : "btn-primary"} btn-block`}
                  onClick={() => onVote(item.id)}
                  disabled={voted || pendingVote !== null}
                  aria-pressed={voted}
                >
                  {voted ? "Your vote" : pendingVote === item.id ? "Saving..." : myVote ? "Move my vote here" : "Vote for this drawing"}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
