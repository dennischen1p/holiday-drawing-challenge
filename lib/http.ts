import { NextResponse } from "next/server";
import { ConfigError } from "./db";
import { configMessage } from "./env";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

export function errorJson(message: string, status = 400): NextResponse {
  return json({ ok: false, error: message }, status);
}

export function configErrorJson(missing: string[]): NextResponse {
  return json({ ok: false, configError: true, missing, message: configMessage(missing) }, 503);
}

export function handleRouteError(err: unknown, fallback: string): NextResponse {
  if (err instanceof ConfigError) return configErrorJson(err.missing);
  console.error(err);
  return errorJson(fallback, 500);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function toId(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : null;
}
