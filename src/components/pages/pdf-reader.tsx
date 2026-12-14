"use client";

import * as React from "react";
import { List, LoaderCircle, ShieldCheck } from "lucide-react";
import { READER_HEADERS, useReaderProtection } from "./protected";
import { cn } from "@/lib/utils";

interface TocEntry {
  title: string;
  page: number;
  level: number;
}

/** Parses "Title | page" lines; leading dashes ("-", "--") set the nesting level. */
export function parseToc(toc: string): TocEntry[] {
  return toc
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const level = (line.match(/^-+/)?.[0].length ?? 0) as number;
      const body = line.replace(/^-+\s*/, "");
      const [title, page] = body.split("|").map((part) => part.trim());
      return { title, page: Number.parseInt(page ?? "", 10) || 1, level };
    });
}

type Status = "loading" | "ready" | "busy" | "error";
const MAX_PARALLEL = 3;

/** Opens a reading session and returns the page count. Throws "busy" when rate limited. */
async function openSession(bookId: string): Promise<{ pages: number; ratio: number; toc?: string }> {
  const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/open`, {
    method: "POST",
    headers: READER_HEADERS,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (res.status === 429) throw new Error("busy");
  if (!res.ok) throw new Error("error");
  return (await res.json()) as { pages: number; ratio: number; toc?: string };
}

/**
 * Protected full-book reader. The PDF itself never reaches the browser: each page is requested
 * on demand as a watermarked image, drawn onto a canvas (so there is no <img> or file URL to
 * save) and released again when it scrolls far away. `offset` converts printed page numbers
 * to PDF pages for the table of contents.
 */
export function PdfReader({
  bookId,
  toc,
  offset: typedOffset,
  title,
  labels,
  tocLang,
}: {
  bookId: string;
  toc: string;
  offset: number;
  title: string;
  /** Language of the table of contents (Arabic books list it right-to-left). */
  tocLang?: "ar" | "en";
  labels: { contents: string; page: string; loading: string; retry: string; protectedNote: string; tooMany: string; readerError: string; paused: string };
}) {
  // A table of contents typed in the admin wins; otherwise use the PDF's own bookmarks (PDF page numbers, so no offset).
  const [outline, setOutline] = React.useState("");
  const typed = toc.trim().length > 0;
  const entries = React.useMemo(() => parseToc(typed ? toc : outline), [typed, toc, outline]);
  const offset = typed ? typedOffset : 0;
  const [page, setPage] = React.useState(1);
  const [showToc, setShowToc] = React.useState(false);
  const [status, setStatus] = React.useState<Status>("loading");
  const [pages, setPages] = React.useState(0);
  const [ratio, setRatio] = React.useState(1.414);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const paused = useReaderProtection(rootRef);

  // Request queue shared by all pages: a few at a time, one session renewal on expiry.
  const queue = React.useRef({ active: 0, waiting: [] as (() => void)[], renewing: null as Promise<unknown> | null, stopped: false });

  React.useEffect(() => {
    let cancelled = false;
    const q = queue.current;
    q.stopped = false;
    openSession(bookId)
      .then((info) => {
        if (cancelled) return;
        setPages(info.pages);
        setOutline(info.toc ?? "");
        if (info.ratio > 0.3 && info.ratio < 4) setRatio(info.ratio);
        setStatus("ready");
      })
      .catch((e: Error) => !cancelled && setStatus(e.message === "busy" ? "busy" : "error"));
    return () => {
      cancelled = true;
      q.stopped = true;
    };
  }, [bookId]);

  const fetchPage = React.useCallback(
    async (n: number, signal: AbortSignal): Promise<ImageBitmap | null> => {
      const q = queue.current;
      if (q.active >= MAX_PARALLEL) await new Promise<void>((resolve) => q.waiting.push(resolve));
      q.active++;
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          if (signal.aborted || q.stopped) return null;
          const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/page/${n}`, {
            headers: READER_HEADERS,
            credentials: "same-origin",
            cache: "no-store",
            signal,
          });
          if (res.status === 401 && attempt === 0) {
            q.renewing ??= openSession(bookId).finally(() => (q.renewing = null));
            await q.renewing;
            continue;
          }
          if (res.status === 429) {
            q.stopped = true;
            setStatus("busy");
            return null;
          }
          if (!res.ok) return null;
          return await createImageBitmap(await res.blob());
        }
        return null;
      } catch {
        return null;
      } finally {
        q.active--;
        q.waiting.shift()?.();
      }
    },
    [bookId],
  );

  /** Scrolls the reader (not the whole page) so a PDF page sits at the top. */
  const scrollToPage = React.useCallback((target: number) => {
    const box = scrollRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-page="${target}"]`);
    if (!box || !el) return;
    box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
  }, []);

  const goTo = (printed: number) => {
    setPage(printed);
    setShowToc(false);
    scrollToPage(Math.min(Math.max(1, printed + offset), pages || 1));
  };

  // Open at the first chapter instead of the blank front pages.
  const first = entries[0]?.page;
  React.useEffect(() => {
    if (status !== "ready" || !first) return;
    scrollToPage(Math.min(Math.max(1, first + offset), pages));
    setPage(first);
  }, [status, first, offset, pages, scrollToPage]);

  return (
    <div ref={rootRef} className="protected-reader glass overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <button
          type="button"
          onClick={() => setShowToc((v) => !v)}
          aria-expanded={showToc}
          className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm font-medium lg:hidden"
        >
          <List className="size-4" aria-hidden /> {labels.contents}
        </button>
        <p className="hidden truncate text-sm font-medium lg:block">{title}</p>
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          <span className="hidden sm:inline">{labels.protectedNote}</span>
        </p>
      </div>
      <div className="grid lg:grid-cols-[20rem_1fr]">
        <nav
          aria-label={labels.contents}
          lang={tocLang}
          dir={tocLang === "ar" ? "rtl" : undefined}
          className={cn(
            "max-h-[75vh] overflow-y-auto border-border p-3 lg:block lg:border-e",
            showToc ? "block border-b" : "hidden",
          )}
        >
          <ol className="grid gap-0.5">
            {entries.map((entry, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => goTo(entry.page)}
                  className={cn(
                    "flex w-full items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors hover:bg-foreground/[0.05]",
                    entry.level === 0 && "font-semibold",
                    entry.level === 1 && "ps-6 text-muted-foreground",
                    entry.level >= 2 && "ps-9 text-xs text-muted-foreground",
                    page === entry.page && "bg-primary/10 text-primary",
                  )}
                >
                  <span>{entry.title}</span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums opacity-70">
                    {labels.page} {entry.page}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div ref={scrollRef} className="relative h-[75vh] overflow-y-auto bg-foreground/[0.04] p-3 sm:p-6" aria-label={title}>
          {status === "loading" && (
            <p className="flex items-center justify-center gap-2 py-24 text-muted-foreground" role="status">
              <LoaderCircle className="size-5 animate-spin" aria-hidden /> {labels.loading}
            </p>
          )}
          {status === "busy" && <p className="py-24 text-center text-muted-foreground">{labels.tooMany}</p>}
          {status === "error" && <p className="py-24 text-center text-muted-foreground">{labels.readerError}</p>}
          {status === "ready" && (
            <div className={cn("mx-auto grid max-w-3xl gap-4 transition-[filter] duration-150", paused && "pointer-events-none blur-2xl")}>
              {Array.from({ length: pages }, (_, i) => (
                <PageCanvas key={i} n={i + 1} ratio={ratio} fetchPage={fetchPage} root={scrollRef} retry={labels.retry} />
              ))}
            </div>
          )}
          {paused && status === "ready" && (
            <p className="pointer-events-none absolute inset-x-0 top-1/3 z-10 px-6 text-center text-sm font-medium">{labels.paused}</p>
          )}
        </div>
      </div>
      <p className="protected-print-note">{labels.protectedNote}</p>
    </div>
  );
}

/** One page: loaded when it nears the viewport, cleared again when it is far away. */
function PageCanvas({
  n,
  ratio: initialRatio,
  fetchPage,
  root,
  retry,
}: {
  n: number;
  ratio: number;
  retry: string;
  fetchPage: (n: number, signal: AbortSignal) => Promise<ImageBitmap | null>;
  root: React.RefObject<HTMLDivElement | null>;
}) {
  const holder = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = React.useState(initialRatio);
  const [phase, setPhase] = React.useState<"idle" | "loading" | "done" | "failed">("idle");
  const [attempt, setAttempt] = React.useState(0);
  const state = React.useRef<{ loaded: boolean; controller: AbortController | null }>({ loaded: false, controller: null });

  React.useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const s = state.current;

    const load = async () => {
      if (s.loaded || s.controller) return;
      const controller = new AbortController();
      s.controller = controller;
      setPhase("loading");
      const bitmap = await fetchPage(n, controller.signal);
      s.controller = null;
      const c = canvas.current;
      if (controller.signal.aborted) {
        bitmap?.close();
        return;
      }
      if (!bitmap || !c) {
        bitmap?.close();
        setPhase("failed");
        return;
      }
      c.width = bitmap.width;
      c.height = bitmap.height;
      c.getContext("2d")?.drawImage(bitmap, 0, 0);
      setRatio(bitmap.height / bitmap.width);
      bitmap.close();
      s.loaded = true;
      setPhase("done");
    };
    const unload = () => {
      s.controller?.abort();
      s.controller = null;
      const c = canvas.current;
      if (s.loaded && c) {
        c.width = 1;
        c.height = 1;
        s.loaded = false;
        setPhase("idle");
      }
    };

    const near = new IntersectionObserver(([e]) => e?.isIntersecting && void load(), { root: root.current, rootMargin: "900px 0px" });
    const far = new IntersectionObserver(([e]) => e && !e.isIntersecting && unload(), { root: root.current, rootMargin: "3500px 0px" });
    near.observe(el);
    far.observe(el);
    return () => {
      near.disconnect();
      far.disconnect();
      unload();
    };
  }, [n, fetchPage, root, attempt]);

  return (
    <div ref={holder} data-page={n} className="relative w-full overflow-hidden rounded-lg bg-white shadow-sm" style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={canvas} className="absolute inset-0 size-full" role="img" aria-label={`${n}`} />
      {phase === "loading" && (
        <span className="absolute inset-0 grid place-items-center text-muted-foreground" role="status">
          <LoaderCircle className="size-6 animate-spin" aria-hidden />
        </span>
      )}
      {phase === "failed" && (
        <button
          type="button"
          onClick={() => {
            setPhase("idle");
            setAttempt((v) => v + 1);
          }}
          className="absolute inset-0 grid place-items-center text-sm text-muted-foreground"
        >
          {retry} ↻
        </button>
      )}
    </div>
  );
}
