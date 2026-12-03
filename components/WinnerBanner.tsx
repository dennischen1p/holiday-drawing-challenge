/* eslint-disable @next/next/no-img-element */
import { BONUSLY_AMOUNT } from "@/lib/config";
import type { WinnerInfo } from "@/lib/types";

interface Props {
  winner: WinnerInfo | null;
  onOpen: () => void;
}

export default function WinnerBanner({ winner, onOpen }: Props) {
  if (!winner) {
    return (
      <section className="winner winner-empty">
        <p className="eyebrow eyebrow-dark">Voting is closed</p>
        <h2 className="winner-name">No winner this time</h2>
        <p>No drawings were submitted.</p>
      </section>
    );
  }
  return (
    <section className="winner" aria-labelledby="winner-heading">
      <button type="button" className="winner-image" onClick={onOpen} aria-label="Open the winning drawing larger">
        <img src={winner.imageUrl} alt={winner.title ? `Winning drawing: ${winner.title}` : "Winning drawing"} />
      </button>
      <div className="winner-text">
        <p className="eyebrow eyebrow-dark">And the winner is</p>
        <h2 id="winner-heading" className="winner-name">{winner.name}</h2>
        {winner.title && <p className="winner-title">&ldquo;{winner.title}&rdquo;</p>}
        <p className="winner-meta">
          Drawing {winner.number} &middot; {winner.votes === 1 ? "1 vote" : `${winner.votes} votes`}
        </p>
        <span className="bonusly-badge">+{BONUSLY_AMOUNT} Bonusly</span>
      </div>
    </section>
  );
}
