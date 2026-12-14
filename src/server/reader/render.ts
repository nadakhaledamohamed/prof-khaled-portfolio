import "server-only";
import * as mupdf from "mupdf";
import sharp from "sharp";
import { loadBookBytes } from "./source";
import { watermarkSvg } from "./watermark";

/** Target width of a rendered page in pixels (crisp on laptops, small enough to stream). */
const TARGET_WIDTH = 1000;
const JPEG_QUALITY = 72;
const CACHE_MS = 5 * 60 * 1000;

interface Cached {
  ref: string;
  doc: mupdf.Document;
  pages: number;
  at: number;
}
let cache: Cached | null = null;

async function open(ref: string) {
  if (cache && cache.ref === ref && Date.now() - cache.at < CACHE_MS) {
    cache.at = Date.now();
    return cache;
  }
  const bytes = await loadBookBytes(ref);
  const doc = mupdf.Document.openDocument(bytes, "application/pdf");
  const next: Cached = { ref, doc, pages: doc.countPages(), at: Date.now() };
  cache?.doc.destroy();
  cache = next;
  return next;
}

export async function pageCount(ref: string) {
  return (await open(ref)).pages;
}

/** Page count and the height/width ratio of the first page (used to size placeholders). */
export async function pageInfo(ref: string) {
  const { doc, pages } = await open(ref);
  const probe = doc.loadPage(Math.min(pages, Math.max(1, Math.floor(pages / 2))) - 1);
  try {
    const [x0, y0, x1, y1] = probe.getBounds();
    return { pages, ratio: Math.round(((y1 - y0) / Math.max(1, x1 - x0)) * 1000) / 1000 };
  } finally {
    probe.destroy();
  }
}

/**
 * The PDF's own bookmarks as "Title | page" lines ("-" per nesting level), with PDF page numbers.
 * Empty when the file has no bookmarks. Used when no table of contents was typed in the admin.
 */
export async function outlineToc(ref: string): Promise<string> {
  const { doc, pages } = await open(ref);
  const lines: string[] = [];
  const walk = (items: ReturnType<mupdf.Document["loadOutline"]> | undefined, depth: number) => {
    for (const item of items ?? []) {
      if (lines.length >= 400) return;
      const title = (item.title ?? "").replace(/[|\r\n]+/g, " ").trim();
      let page = item.page ?? -1;
      if (page < 0 && item.uri) {
        try {
          page = doc.resolveLink(item.uri);
        } catch {
          page = -1;
        }
      }
      if (title && page >= 0 && page < pages) lines.push(`${"-".repeat(Math.min(depth, 2))}${depth ? " " : ""}${title.slice(0, 160)} | ${page + 1}`);
      walk(item.down, depth + 1);
    }
  };
  try {
    walk(doc.loadOutline(), 0);
  } catch {
    return "";
  }
  return lines.join("\n");
}

/** Renders one page to a JPEG with the visitor's watermark baked into the pixels. */
export async function renderPage(ref: string, pageNumber: number, label: string): Promise<Buffer | null> {
  const { doc, pages } = await open(ref);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pages) return null;
  const page = doc.loadPage(pageNumber - 1);
  try {
    const [x0, y0, x1] = page.getBounds();
    const scale = Math.min(3, Math.max(1, TARGET_WIDTH / Math.max(1, x1 - x0)));
    void y0;
    const pixmap = page.toPixmap(mupdf.Matrix.scale(scale, scale), mupdf.ColorSpace.DeviceRGB, false, true);
    try {
      const png = Buffer.from(pixmap.asPNG());
      const meta = await sharp(png).metadata();
      const width = meta.width ?? TARGET_WIDTH;
      const height = meta.height ?? Math.round(TARGET_WIDTH * 1.4);
      return await sharp(png)
        .composite([{ input: Buffer.from(watermarkSvg(width, height, label)), top: 0, left: 0 }])
        .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
        .toBuffer();
    } finally {
      pixmap.destroy();
    }
  } finally {
    page.destroy();
  }
}
