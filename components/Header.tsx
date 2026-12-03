import Logo from "./Logo";
import { GAME_TITLE } from "@/lib/config";
import type { Phase, Player } from "@/lib/types";

const PHASE_LABELS: Record<Phase, string> = {
  submitting: "Submissions open",
  voting: "Voting open",
  closed: "Winner announced",
};

interface Props {
  player: Player;
  prompt: string | null;
  phase: Phase | null;
  onSwitchUser: () => void;
}

export default function Header({ player, prompt, phase, onSwitchUser }: Props) {
  return (
    <header className="hero">
      <div className="container">
        <div className="hero-top">
          <Logo />
          <div className="hero-user">
            <span className="hero-user-name">
              Signed in as <strong>{player.name}</strong>
            </span>
            <button type="button" className="link-button link-light" onClick={onSwitchUser}>
              Not you?
            </button>
          </div>
        </div>
        <div className="hero-body">
          <div className="hero-title-row">
            <h1 className="hero-title">{GAME_TITLE}</h1>
            {phase && (
              <span className={`pill pill-${phase}`}>
                <span className="pill-dot" aria-hidden="true" />
                {PHASE_LABELS[phase]}
              </span>
            )}
          </div>
          <p className="eyebrow eyebrow-dark">Today&apos;s drawing prompt</p>
          <p className="hero-prompt">{prompt ?? "Loading..."}</p>
        </div>
      </div>
    </header>
  );
}
