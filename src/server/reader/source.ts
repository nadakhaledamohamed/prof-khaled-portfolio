import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getRawSiteContent } from "@/server/content";
import { isBlobUrl } from "@/server/media";

/**
 * Finds the real file behind a book. The public site never sees these locations: the
 * browser only ever gets watermarked page images or one section of text at a time.
 *
 *  - "/content/<file>"  → read from private/books/<file> (not inside public/, so it has no URL)
 *  - https://….public.blob.vercel-storage.com/…  → fetched server-side (admin uploads)
 */
export type BookKind = "pdf" | "ebook";

const SAFE_NAME = /^[A-Za-z0-9._-]+$/;
const PRIVATE_DIR = path.join(process.cwd(), "private", "books");

export async function bookFileRef(bookId: string, kind: BookKind): Promise<string | null> {
  const { data } = await getRawSiteContent();
  const book = data.books.find((b) => b.id === bookId);
  return (kind === "pdf" ? book?.pdf : book?.ebook) || null;
}

const MAX_BYTES = 40 * 1024 * 1024;

export async function loadBookBytes(ref: string): Promise<Buffer> {
  if (ref.startsWith("/content/")) {
    const name = path.basename(ref);
    if (!SAFE_NAME.test(name)) throw new Error("Bad file name.");
    return readFile(path.join(PRIVATE_DIR, name));
  }
  if (isBlobUrl(ref)) {
    const res = await fetch(ref, { cache: "no-store" });
    if (!res.ok) throw new Error(`Source returned ${res.status}.`);
    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > MAX_BYTES) throw new Error("File too large.");
    return Buffer.from(await res.arrayBuffer());
  }
  throw new Error("Unsupported book source.");
}
