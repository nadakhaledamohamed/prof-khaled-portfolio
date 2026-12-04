import { NextResponse } from "next/server";
import { bookFileRef, loadBookBytes } from "@/server/reader/source";
import { PRIVATE_HEADERS, RETRY_AFTER, READER_COOKIE, allow, clientIp, isTrustedFetch, readSession, startSession } from "@/server/reader/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Section {
  id: string;
  title: string;
  num?: string;
  page: number;
  lvl?: number;
}
interface Ebook {
  title: string;
  author: string;
  publisher: string;
  year: string;
  isbn: string;
  chapters: (Section & { label: string; secs: Section[] })[];
  content: Record<string, string>;
}

let cached: { ref: string; book: Ebook; at: number } | null = null;
async function loadEbook(ref: string): Promise<Ebook> {
  if (cached && cached.ref === ref && Date.now() - cached.at < 5 * 60 * 1000) return cached.book;
  const book = JSON.parse((await loadBookBytes(ref)).toString("utf8")) as Ebook;
  cached = { ref, book, at: Date.now() };
  return book;
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟـ]/g, "") // Arabic diacritics and tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[̀-ͯ]/g, "");

type Ctx = { params: Promise<{ id: string }> };

/**
 * Full-text e-book, delivered in small pieces and only to a live reading session:
 *   ?part=toc            chapters and sections (no text)
 *   ?part=sec&s=<id>     the HTML of one section
 *   ?part=search&q=...   ids of sections that match (searched on the server)
 * The whole book is never sent in one response, and each piece counts against the quota.
 */
export async function GET(request: Request, { params }: Ctx) {
  const { id } = await params;
  const deny = (status: number, error: string, extra: Record<string, string> = {}) =>
    NextResponse.json({ error }, { status, headers: { ...PRIVATE_HEADERS, ...extra } });

  if (!isTrustedFetch(request)) return deny(403, "Not allowed.");
  const ref = await bookFileRef(id, "ebook");
  if (!ref) return deny(404, "Not found.");

  const url = new URL(request.url);
  const part = url.searchParams.get("part");
  const ip = clientIp(request);

  try {
    let session = await readSession(request, id);
    let fresh: Awaited<ReturnType<typeof startSession>> | null = null;
    if (!session && part === "toc") {
      fresh = await startSession(id);
      session = { vid: fresh.vid, book: id };
    }
    if (!session) return deny(401, "Session expired.");
    if (!(await allow(session, ip))) return deny(429, "Too many requests.", { "Retry-After": RETRY_AFTER });

    const book = await loadEbook(ref);
    let body: unknown;
    if (part === "toc") {
      body = {
        title: book.title,
        author: book.author,
        publisher: book.publisher,
        year: book.year,
        isbn: book.isbn,
        chapters: book.chapters,
        readable: Object.keys(book.content).filter((k) => book.content[k]?.trim()),
        vid: session.vid,
      };
    } else if (part === "sec") {
      const s = url.searchParams.get("s") ?? "";
      const html = Object.hasOwn(book.content, s) ? book.content[s] : undefined;
      if (html === undefined) return deny(404, "No such section.");
      body = { html };
    } else if (part === "search") {
      const q = fold((url.searchParams.get("q") ?? "").trim()).slice(0, 80);
      if (q.length < 2) return deny(400, "Query too short.");
      const words = q.split(/\s+/);
      const all = book.chapters.flatMap((c) => [c, ...c.secs]);
      const ids = all
        .filter((s) => {
          const hay = fold(`${s.title} ${(book.content[s.id] ?? "").replace(/<[^>]+>/g, " ")}`);
          return words.every((w) => hay.includes(w));
        })
        .map((s) => s.id)
        .slice(0, 60);
      body = { ids };
    } else {
      return deny(400, "Bad request.");
    }

    const res = NextResponse.json(body, { headers: PRIVATE_HEADERS });
    if (fresh) {
      res.cookies.set(READER_COOKIE, fresh.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/api/books",
        maxAge: fresh.maxAge,
      });
    }
    return res;
  } catch (error) {
    console.error("[reader] ebook failed:", error instanceof Error ? error.message : error);
    return deny(503, "Unavailable.");
  }
}
