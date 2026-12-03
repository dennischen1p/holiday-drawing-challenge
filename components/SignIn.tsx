"use client";

import { useState, type FormEvent } from "react";
import Logo from "./Logo";
import { ALLOWED_EMAIL_DOMAIN, GAME_TITLE, MAX_NAME_LENGTH } from "@/lib/config";
import { cleanName, isAllowedEmail, normalizeEmail } from "@/lib/text";
import type { Player } from "@/lib/types";

interface Props {
  onSignIn: (player: Player) => void;
}

export default function SignIn({ onSignIn }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = cleanName(name);
    const cleanedEmail = normalizeEmail(email);
    if (!cleanedName) {
      setError("Please enter your name.");
      return;
    }
    if (!isAllowedEmail(cleanedEmail)) {
      setError(`Please use your @${ALLOWED_EMAIL_DOMAIN} work email.`);
      return;
    }
    setError(null);
    onSignIn({ name: cleanedName, email: cleanedEmail });
  }

  return (
    <main className="signin">
      <div className="signin-card">
        <Logo />
        <p className="eyebrow eyebrow-dark">1Password holiday fun</p>
        <h1 className="signin-title">{GAME_TITLE}</h1>
        <p className="signin-lead">
          Draw something festive, upload a photo of it, then vote for your favorite. The winner gets 15 Bonusly.
        </p>
        <form className="signin-form" onSubmit={submit} noValidate>
          <label className="field-label field-label-dark" htmlFor="signin-name">
            Your name
          </label>
          <input
            id="signin-name"
            className="input input-dark"
            type="text"
            autoComplete="name"
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <label className="field-label field-label-dark" htmlFor="signin-email">
            Work email
          </label>
          <input
            id="signin-email"
            className="input input-dark"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={`you@${ALLOWED_EMAIL_DOMAIN}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {error && (
            <p className="form-error form-error-dark" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block">
            Start playing
          </button>
        </form>
      </div>
    </main>
  );
}
