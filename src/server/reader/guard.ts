import "server-only";
import { randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { db } from "@/server/db";

/**
 * Reader access control for protected books (no accounts: visitors read anonymously).
 *
 *  1. POST /api/books/:id/open starts a reading session: a signed, HttpOnly, SameSite=Strict
 *     cookie bound to one book and valid for 20 minutes. It carries a random visitor id that
 *     is also printed into every page as the watermark.
 *  2. Page / text requests must carry that cookie *and* come from the site's own scripts
 *     (X-Reader header, same-origin fetch). Plain <img>, <iframe>, links, curl and other sites
 *     are refused.
 *  3. Every request is counted per visitor and per IP in Postgres (shared by all server
 *     instances). Going over the quota returns 429.
 */
export const READER_COOKIE = "km_reader";
const SESSION_SECONDS = 20 * 60;
const WINDOW_SECONDS = 5 * 60;

/** Pages (or text sections) one visitor / one IP may fetch per 5-minute window. */
export const LIMITS = { visitor: 90, ip: 240 } as const;

const DEV_SECRET = "development-only-secret-do-not-use-in-production-0001";
function key() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("ADMIN_SESSION_SECRET must be set.");
    return new TextEncoder().encode(DEV_SECRET);
  }
  // Separate key from the admin session so a reader token can never be used as an admin one.
  return new TextEncoder().encode(`reader:${secret}`);
}

export interface ReaderSession {
  vid: string;
  book: string;
}

export async function startSession(book: string, previous?: ReaderSession | null) {
  const vid = previous?.book === book ? previous.vid : randomBytes(5).toString("hex").toUpperCase();
  const token = await new SignJWT({ vid, book })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(key());
  return { vid, token, maxAge: SESSION_SECONDS };
}

export async function readSession(request: Request, book: string): Promise<ReaderSession | null> {
  const raw = request.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${READER_COOKIE}=`));
  if (!raw) return null;
  try {
    const { payload } = await jwtVerify(raw.slice(READER_COOKIE.length + 1), key(), { algorithms: ["HS256"] });
    if (payload.book !== book || typeof payload.vid !== "string") return null;
    return { vid: payload.vid, book };
  } catch {
    return null;
  }
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

/**
 * Only the site's own scripts may call the reader API: a same-origin fetch() that sets
 * X-Reader. Browsers add Sec-Fetch-* themselves and scripts on other sites cannot forge them.
 */
export function isTrustedFetch(request: Request) {
  if (request.headers.get("x-reader") !== "1") return false;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const dest = request.headers.get("sec-fetch-dest");
  if (dest && dest !== "empty") return false;
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("host");
    try {
      if (new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

const memory = new Map<string, number>();

async function bump(k: string, bucket: number): Promise<number> {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
    if (process.env.NODE_ENV === "production") throw new Error("No database for rate limiting.");
    const id = `${k}:${bucket}`;
    memory.set(id, (memory.get(id) ?? 0) + 1);
    return memory.get(id)!;
  }
  const q = await db();
  const rows = (await q`
    INSERT INTO web_reader_hits (key, bucket, hits) VALUES (${k}, ${bucket}, 1)
    ON CONFLICT (key, bucket) DO UPDATE SET hits = web_reader_hits.hits + 1
    RETURNING hits
  `) as { hits: number }[];
  if (Math.random() < 0.02) {
    await q`DELETE FROM web_reader_hits WHERE bucket < ${bucket - 12}`.catch(() => undefined);
  }
  return rows[0]?.hits ?? 1;
}

/** Counts one request. Returns false when the visitor or IP is over quota. Fails closed. */
export async function allow(session: ReaderSession, ip: string, cost = 1): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
  let visitor = 0;
  let address = 0;
  for (let i = 0; i < cost; i++) {
    visitor = await bump(`v:${session.vid}`, bucket);
    address = await bump(`ip:${ip}`, bucket);
  }
  return visitor <= LIMITS.visitor && address <= LIMITS.ip;
}

export const RETRY_AFTER = String(WINDOW_SECONDS);

export const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Disposition": "inline",
} as const;

/** Generic per-key quota in the same 5-minute window (used by the assistant API). Fails closed. */
export async function rateLimit(key: string, limit: number): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
  return (await bump(key, bucket)) <= limit;
}
