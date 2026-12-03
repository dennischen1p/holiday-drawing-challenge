"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AdminPanel from "./AdminPanel";
import Gallery from "./Gallery";
import Header from "./Header";
import Leaderboard from "./Leaderboard";
import Lightbox, { type LightboxImage } from "./Lightbox";
import SignIn from "./SignIn";
import SubmitPanel from "./SubmitPanel";
import WinnerBanner from "./WinnerBanner";
import { POLL_INTERVAL_MS } from "@/lib/config";
import { cleanName, isAllowedEmail, normalizeEmail } from "@/lib/text";
import type { GalleryItem, MySubmission, Phase, Player, PublicState, StateResponse } from "@/lib/types";

const PLAYER_STORAGE = "hdc-player";

function loadPlayer(): Player | null {
  try {
    const raw = localStorage.getItem(PLAYER_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Player>;
    const email = normalizeEmail(parsed.email);
    const name = cleanName(parsed.name);
    return name && isAllowedEmail(email) ? { name, email } : null;
  } catch {
    return null;
  }
}

export default function Game() {
  const [ready, setReady] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);
  const [state, setState] = useState<PublicState | null>(null);
  const [configMessage, setConfigMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingVote, setPendingVote] = useState<number | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<(LightboxImage & { phase: Phase }) | null>(null);
  const joined = useRef(false);

  // localStorage only exists in the browser, so read it after the first render.
  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    setPlayer(loadPlayer());
    setReady(true);
  }, []);

  const refresh = useCallback(async () => {
    if (!player) return;
    const params = new URLSearchParams({ email: player.email });
    if (!joined.current) {
      params.set("join", "1");
      params.set("name", player.name);
    }
    try {
      const res = await fetch(`/api/state?${params.toString()}`, { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as StateResponse | null;
      if (!data) {
        setLoadError("The server sent an unexpected response. Retrying...");
      } else if (data.ok) {
        joined.current = true;
        setState(data);
        setConfigMessage(null);
        setLoadError(null);
      } else if (data.configError) {
        setConfigMessage(data.message);
      } else {
        setLoadError(data.error);
      }
    } catch {
      setLoadError("Can't reach the server. Retrying...");
    }
  }, [player]);

  useEffect(() => {
    if (!player) return;
    joined.current = false;
    // eslint-disable-next-line react/set-state-in-effect
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [player, refresh]);

  const phase = state?.phase ?? null;

  const closeLightbox = useCallback(() => setLightbox(null), []);

  function signIn(next: Player) {
    localStorage.setItem(PLAYER_STORAGE, JSON.stringify(next));
    setState(null);
    setPlayer(next);
  }

  function switchUser() {
    localStorage.removeItem(PLAYER_STORAGE);
    setPlayer(null);
    setState(null);
    setConfigMessage(null);
    setLoadError(null);
  }

  function onSubmitted(submission: MySubmission) {
    setState((prev) => (prev ? { ...prev, mySubmission: submission } : prev));
    void refresh();
  }

  async function vote(id: number) {
    if (!player || pendingVote !== null) return;
    setPendingVote(id);
    setVoteError(null);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: player.email, submissionId: id }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: true; myVote: number }
        | { ok: false; error?: string; message?: string }
        | null;
      if (data && data.ok) {
        setState((prev) => (prev ? { ...prev, myVote: data.myVote } : prev));
      } else {
        setVoteError((data && !data.ok && (data.error || data.message)) || "Your vote could not be saved.");
      }
    } catch {
      setVoteError("Your vote could not be saved. Check your connection and try again.");
    } finally {
      setPendingVote(null);
      void refresh();
    }
  }

  function openItem(item: GalleryItem, revealed: boolean) {
    if (!phase) return;
    setLightbox({
      phase,
      imageUrl: item.imageUrl,
      label: `Drawing ${item.number}`,
      title: item.title,
      caption: revealed && item.name ? `by ${item.name}` : item.isMine ? "Yours" : undefined,
    });
  }

  if (!ready) return <div className="signin" aria-busy="true" />;
  if (!player) return <SignIn onSignIn={signIn} />;

  const showLeaderboard = state !== null && state.phase !== "submitting";

  return (
    <>
      <Header player={player} prompt={state?.prompt ?? null} phase={phase} onSwitchUser={switchUser} />

      <main className="page">
        <div className="container">
          {configMessage && (
            <div className="notice notice-error" role="alert">
              <strong>Setup needed.</strong> {configMessage}
            </div>
          )}
          {loadError && !configMessage && (
            <div className="notice notice-warn" aria-live="polite">
              {loadError}
            </div>
          )}

          {!state && !configMessage && <p className="muted loading">Loading the game...</p>}

          {state && state.phase === "closed" && (
            <WinnerBanner
              winner={state.winner}
              onOpen={() =>
                state.winner &&
                setLightbox({
                  phase: "closed",
                  imageUrl: state.winner.imageUrl,
                  label: `Drawing ${state.winner.number}`,
                  title: state.winner.title,
                  caption: `by ${state.winner.name}`,
                })
              }
            />
          )}

          {state && (
            <div className={showLeaderboard ? "layout layout-with-board" : "layout"}>
              <div className="layout-main">
                {state.phase === "submitting" && (
                  <SubmitPanel
                    player={player}
                    mySubmission={state.mySubmission}
                    blobReady={state.blobReady}
                    submissionCount={state.submissionCount}
                    onSubmitted={onSubmitted}
                  />
                )}

                {state.phase === "voting" && (
                  <section aria-labelledby="vote-heading">
                    <p className="eyebrow">Step 2 of 2</p>
                    <h2 id="vote-heading" className="section-title">Vote for your favorite</h2>
                    <p className="muted">
                      You have one vote and can move it until voting closes. Drawings are anonymous. Click a drawing to see it larger.
                    </p>
                    {voteError && (
                      <div className="notice notice-error" role="alert">
                        {voteError}
                      </div>
                    )}
                    <Gallery
                      mode="voting"
                      items={state.gallery}
                      myVote={state.myVote}
                      pendingVote={pendingVote}
                      winnerId={null}
                      onVote={vote}
                      onOpen={(item) => openItem(item, false)}
                    />
                  </section>
                )}

                {state.phase === "closed" && (
                  <section aria-labelledby="results-heading">
                    <p className="eyebrow">Results</p>
                    <h2 id="results-heading" className="section-title">All drawings</h2>
                    <Gallery
                      mode="results"
                      items={state.gallery}
                      myVote={state.myVote}
                      pendingVote={null}
                      winnerId={state.winner?.id ?? null}
                      onVote={() => undefined}
                      onOpen={(item) => openItem(item, true)}
                    />
                  </section>
                )}
              </div>

              {showLeaderboard && (
                <aside className="layout-side">
                  <Leaderboard phase={state.phase} entries={state.leaderboard} myVote={state.myVote} />
                </aside>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-row">
            <p className="muted small">
              Signed in as {player.name} ({player.email}).{" "}
              <button type="button" className="link-button" onClick={switchUser}>
                Not you?
              </button>
            </p>
          </div>
          <AdminPanel onGameChanged={() => void refresh()} />
        </div>
      </footer>

      {/* The lightbox closes by itself when the game moves to another phase. */}
      {lightbox && lightbox.phase === phase && <Lightbox image={lightbox} onClose={closeLightbox} />}
    </>
  );
}
