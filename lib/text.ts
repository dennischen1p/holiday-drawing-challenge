// Small text helpers shared by the browser and the server.
import {
  ALLOWED_EMAIL_DOMAIN,
  MAX_NAME_LENGTH,
  MAX_PROMPT_LENGTH,
  MAX_TITLE_LENGTH,
} from "./config";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const EMAIL_PATTERN = new RegExp(
  `^[a-z0-9._%+-]+@${escapeRegExp(ALLOWED_EMAIL_DOMAIN.toLowerCase())}$`,
);

/** Emails are the player identity everywhere: always trimmed and lowercased. */
export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

export function isAllowedEmail(raw: unknown): boolean {
  const email = normalizeEmail(raw);
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

export function emailUsername(raw: unknown): string {
  return normalizeEmail(raw).split("@")[0] ?? "";
}

function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, max);
}

export function cleanName(raw: unknown): string {
  return cleanText(raw, MAX_NAME_LENGTH);
}

export function cleanTitle(raw: unknown): string {
  return cleanText(raw, MAX_TITLE_LENGTH);
}

export function cleanPrompt(raw: unknown): string {
  return cleanText(raw, MAX_PROMPT_LENGTH);
}
