import { env } from "cloudflare:workers";
import type { NextRequest } from "next/server";

export type AvatarMode = "male" | "female";

export type RestartSession = {
  profileId: string;
  displayName: string;
  avatar: AvatarMode;
  issuedAt: number;
};

export const SESSION_COOKIE = "restart_os_session";

function runtimeValue(key: string) {
  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  return runtimeEnv[key] || process.env[key];
}

export function configuredAccessCode() {
  return runtimeValue("APP_ACCESS_CODE") ?? "";
}

function sessionSecret() {
  return runtimeValue("SESSION_SECRET") || runtimeValue("APP_ACCESS_CODE") || "";
}

function toBase64Url(value: Uint8Array | string) {
  const binary = typeof value === "string" ? value : String.fromCharCode(...value);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function signature(payload: string) {
  const secret = sessionSecret();
  if (!secret) return "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const result = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(result));
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

export async function createSessionToken(session: RestartSession) {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(session)));
  return `${payload}.${await signature(payload)}`;
}

export async function readSession(request: NextRequest): Promise<RestartSession | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature) return null;
  const expected = await signature(payload);
  if (!expected || !constantTimeEqual(suppliedSignature, expected)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as RestartSession;
    if (!parsed.profileId || !parsed.issuedAt || Date.now() - parsed.issuedAt > 1000 * 60 * 60 * 24 * 30) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function safeAvatar(value: unknown): AvatarMode {
  return value === "female" ? "female" : "male";
}

export function safeDisplayName(value: unknown) {
  const name = typeof value === "string" ? value.trim().slice(0, 24) : "";
  return name || "重启者";
}

export function generateRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const raw = Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
  return `RO-${raw.slice(0, 3)}-${raw.slice(3)}`;
}

export async function hashRecoveryCode(code: string) {
  const normalized = code.trim().toUpperCase();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${normalized}:${sessionSecret()}`));
  return toBase64Url(new Uint8Array(digest));
}
