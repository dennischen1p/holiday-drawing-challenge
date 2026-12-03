"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_PROMPT_LENGTH, POLL_INTERVAL_MS } from "@/lib/config";
import type { AdminResponse, AdminStatus, Phase } from "@/lib/types";

const KEY_STORAGE = "hdc-admin-key";

const PHASE_NAMES: Record<Phase, string> = {
  submitting: "Submissions open",
  voting: "Voting open",
  closed: "Closed, winner crowned",
};

interface Props {
  onGameChanged: () => void;
}

async function callAdmin(key: string, body: Record<string, unknown>): Promise<{ status: number; data: AdminResponse }> {
  try {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as AdminResponse | null;
    return { status: res.status, data: data ?? { ok: false, error: "Unexpected server response." } };
  } catch {
    return { status: 0, data: { ok: false, error: "Can't reach the server." } };
  }
}

function errorText(data: AdminResponse): string {
  if (data.ok) return "";
  return "configError" in data && data.configError ? data.message : data.error;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }
}

export default function AdminPanel({ onGameChanged }: Props) {
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [promptDraft, setPromptDraft] = useState("");
  const [promptDirty, setPromptDirty] = useState(false);
  const [promptSaved, setPromptSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);

  const applyStatus = useCallback((next: AdminStatus) => setStatus(next), []);

  const refresh = useCallback(
    async (key: string) => {
      const { status: code, data } = await callAdmin(key, { action: "status" });
      if (code === 401) {
        sessionStorage.removeItem(KEY_STORAGE);
        setAdminKey(null);
        setStatus(null);
        return;
      }
      if (data.ok) {
        applyStatus(data);
        setError(null);
      } else {
        setError(errorText(data));
      }
    },
    [applyStatus],
  );

  // Restore an organizer session in this tab.
  useEffect(() => {
    const saved = sessionStorage.getItem(KEY_STORAGE);
    // eslint-disable-next-line react/set-state-in-effect
    if (saved) setAdminKey(saved);
  }, []);

  useEffect(() => {
    if (!adminKey) return;
    // eslint-disable-next-line react/set-state-in-effect
    void refresh(adminKey);
    const timer = window.setInterval(() => void refresh(adminKey), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [adminKey, refresh]);


  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) {
      setLoginError("Please enter the organizer key.");
      return;
    }
    setBusy("login");
    const { status: code, data } = await callAdmin(key, { action: "status" });
    setBusy(null);
    if (code === 401) {
      setLoginError("That organizer key is not correct.");
      return;
    }
    if (!data.ok && code !== 503) {
      setLoginError(errorText(data));
      return;
    }
    if (!data.ok && "configError" in data && data.configError && data.missing.includes("ADMIN_KEY")) {
      setLoginError(data.message);
      return;
    }
    sessionStorage.setItem(KEY_STORAGE, key);
    setAdminKey(key);
    setKeyInput("");
    setLoginError(null);
    setShowLogin(false);
    if (data.ok) applyStatus(data);
    else setError(errorText(data));
    window.setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function logout() {
    sessionStorage.removeItem(KEY_STORAGE);
    setAdminKey(null);
    setStatus(null);
    setError(null);
  }

  async function run(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    if (!adminKey) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    setError(null);
    const { status: code, data } = await callAdmin(adminKey, { action, ...extra });
    setBusy(null);
    if (code === 401) {
      logout();
      return;
    }
    if (data.ok) {
      applyStatus(data);
      onGameChanged();
      if (action === "setPrompt") {
        setPromptDirty(false);
        setPromptSaved(true);
        window.setTimeout(() => setPromptSaved(false), 2500);
      }
    } else {
      setError(errorText(data));
    }
  }

  if (!adminKey) {
    return (
      <div className="organizer-login">
        {!showLogin ? (
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setShowLogin(true);
              window.setTimeout(() => keyInputRef.current?.focus(), 0);
            }}
          >
            Organizer login &rarr;
          </button>
        ) : (
          <form className="login-form" onSubmit={login}>
            <label className="field-label" htmlFor="admin-key">
              Organizer key
            </label>
            <div className="inline-row">
              <input
                id="admin-key"
                className="input"
                type="password"
                autoComplete="current-password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                ref={keyInputRef}
              />
              <button type="submit" className="btn btn-primary" disabled={busy === "login"}>
                {busy === "login" ? "Checking..." : "Unlock"}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowLogin(false)}>
                Cancel
              </button>
            </div>
            {loginError && (
              <p className="form-error" role="alert">
                {loginError}
              </p>
            )}
          </form>
        )}
      </div>
    );
  }

  const phase = status?.phase ?? null;
  const winner = status?.winner ?? null;
  // Show the saved prompt unless the organizer is editing it.
  const promptValue = promptDirty ? promptDraft : status?.prompt ?? "";

  return (
    <section className="admin" ref={panelRef} aria-labelledby="admin-heading">
      <div className="admin-head">
        <div>
          <p className="eyebrow">Organizer</p>
          <h2 id="admin-heading" className="section-title">Organizer controls</h2>
        </div>
        <button type="button" className="btn btn-secondary" onClick={logout}>
          Log out
        </button>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}

      {status ? (
        <>
          <p className="admin-status">
            <span><strong>Phase:</strong> {phase ? PHASE_NAMES[phase] : ""}</span>
            <span><strong>Players:</strong> {status.players}</span>
            <span><strong>Submissions:</strong> {status.submissions}</span>
            <span><strong>Votes:</strong> {status.votes}</span>
          </p>
          {!status.blobReady && (
            <div className="notice notice-error">
              Image storage is not connected. Connect a Blob store to this project in Vercel (Storage tab), then redeploy. See README.
            </div>
          )}

          <form
            className="prompt-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run("setPrompt", { prompt: promptValue });
            }}
          >
            <label className="field-label" htmlFor="admin-prompt">
              Drawing prompt
            </label>
            <div className="inline-row">
              <input
                id="admin-prompt"
                className="input"
                type="text"
                maxLength={MAX_PROMPT_LENGTH}
                value={promptValue}
                onChange={(e) => {
                  setPromptDraft(e.target.value);
                  setPromptDirty(true);
                }}
              />
              <button type="submit" className="btn btn-primary" disabled={busy !== null || !promptValue.trim()}>
                {busy === "setPrompt" ? "Saving..." : "Save"}
              </button>
            </div>
            {promptSaved && <p className="success small">Prompt saved. Everyone sees it within a few seconds.</p>}
          </form>

          <div className="steps">
            <div className={`step${phase === "submitting" ? " step-current" : ""}`}>
              <p className="step-number">Step 1</p>
              <h3 className="step-title">Close submissions and open voting</h3>
              <p className="muted small">Everyone sees the anonymous gallery and can vote.</p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={phase !== "submitting" || busy !== null}
                onClick={() =>
                  void run(
                    "closeSubmissions",
                    {},
                    `Close submissions and open voting? ${status.submissions} drawing(s) submitted. Nobody can submit after this.`,
                  )
                }
              >
                {busy === "closeSubmissions" ? "Closing..." : phase === "submitting" ? "Close submissions" : "Done"}
              </button>
            </div>

            <div className={`step${phase === "voting" ? " step-current" : ""}`}>
              <p className="step-number">Step 2</p>
              <h3 className="step-title">Close voting and crown the winner</h3>
              <p className="muted small">Reveals the artists and the winner to everyone.</p>
              <button
                type="button"
                className="btn btn-primary"
                disabled={phase !== "voting" || busy !== null}
                onClick={() => void run("closeVoting", {}, `Close voting and crown the winner? ${status.votes} vote(s) so far.`)}
              >
                {busy === "closeVoting" ? "Closing..." : phase === "closed" ? "Done" : "Close voting"}
              </button>
            </div>

            <div className={`step step-danger${phase === "closed" ? " step-current" : ""}`}>
              <p className="step-number">Step 3</p>
              <h3 className="step-title">Reset game</h3>
              <p className="muted small">Deletes all drawings, votes and images, and reopens submissions.</p>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy !== null}
                onClick={() =>
                  void run(
                    "reset",
                    {},
                    "Reset the game? This permanently deletes every drawing, vote and uploaded image, and reopens submissions.",
                  )
                }
              >
                {busy === "reset" ? "Resetting..." : "Reset game"}
              </button>
            </div>
          </div>

          {phase === "closed" && (
            <div className="winner-box">
              <p className="eyebrow">Winner</p>
              {winner ? (
                <>
                  <div className="winner-box-row">
                    <img src={winner.imageUrl} alt="" className="thumb" />
                    <dl className="winner-facts">
                      <dt>Name</dt>
                      <dd>{winner.name}</dd>
                      <dt>Email</dt>
                      <dd>{winner.email}</dd>
                      <dt>Title</dt>
                      <dd>{winner.title || "Untitled"}</dd>
                      <dt>Votes</dt>
                      <dd>{winner.votes}</dd>
                    </dl>
                  </div>
                  <label className="field-label" htmlFor="bonusly-message">
                    Bonusly message
                  </label>
                  <textarea
                    id="bonusly-message"
                    className="input textarea"
                    readOnly
                    rows={2}
                    value={winner.bonuslyMessage}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <div className="inline-row">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={async () => {
                        const ok = await copyText(winner.bonuslyMessage);
                        setCopied(ok);
                        if (!ok) setError("Copy failed. Select the message and copy it manually.");
                        window.setTimeout(() => setCopied(false), 2500);
                      }}
                    >
                      {copied ? "Copied" : "Copy"}
                    </button>
                    {winner.bonuslySent ? (
                      <>
                        <span className="badge badge-sent">Bonusly sent</span>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={busy !== null}
                          onClick={() => void run("markSent", { sent: false })}
                        >
                          Undo
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy !== null}
                        onClick={() => void run("markSent", { sent: true })}
                      >
                        Mark as sent
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="muted">No drawings were submitted, so there is no winner.</p>
              )}
            </div>
          )}

          <details className="moderation">
            <summary>Moderation: all submissions ({status.entries.length})</summary>
            {status.entries.length === 0 ? (
              <p className="muted">No submissions yet.</p>
            ) : (
              <ul className="mod-list">
                {status.entries.map((entry) => (
                  <li key={entry.id} className="mod-row">
                    <a href={entry.imageUrl} target="_blank" rel="noreferrer" className="mod-thumb-link">
                      <img src={entry.imageUrl} alt={`Drawing by ${entry.name}`} className="thumb" loading="lazy" />
                    </a>
                    <div className="mod-info">
                      <strong>{entry.name}</strong>
                      <span className="muted small">{entry.email}</span>
                      <span className="small">
                        {entry.number ? `Drawing ${entry.number} \u00b7 ` : ""}
                        {entry.title || "Untitled"} &middot; {entry.votes} vote(s)
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-outline"
                      disabled={busy !== null}
                      onClick={() =>
                        void run(
                          "remove",
                          { submissionId: entry.id },
                          `Remove the drawing by ${entry.name}? Its image and votes are deleted.`,
                        )
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </>
      ) : (
        !error && <p className="muted">Loading organizer controls...</p>
      )}
    </section>
  );
}
