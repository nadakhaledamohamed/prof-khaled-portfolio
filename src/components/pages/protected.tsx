"use client";

import * as React from "react";

/** Header every reader request carries; the API refuses requests without it. */
export const READER_HEADERS = { "X-Reader": "1" } as const;

/**
 * Browser-side deterrents for a protected reading view. These raise the effort for casual
 * copying; they cannot stop a determined person (a photo of the screen always works), which is
 * why the real protection is on the server (watermarked pages, no original file, quotas).
 *
 *  - blocks the context menu, drag, text selection, copy/cut and the common save / print /
 *    view-source shortcuts while the reader is on screen
 *  - hides the content when the tab or window loses focus (screenshot tools usually take it)
 *  - printing shows a notice instead of the book (see globals.css)
 */
export function useReaderProtection(ref: React.RefObject<HTMLElement | null>, onPause?: (paused: boolean) => void) {
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    const stop = (e: Event) => e.preventDefault();
    const inside = (e: Event) => (e.target instanceof Node && el?.contains(e.target)) || e.target === document.body;

    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && ["s", "p", "c", "x", "a", "u"].includes(k)) e.preventDefault();
      if (mod && e.shiftKey && ["i", "j", "c", "s"].includes(k)) e.preventDefault();
      if (e.key === "F12") e.preventDefault();
      if (e.key === "PrintScreen") {
        navigator.clipboard?.writeText("").catch(() => undefined);
        setPaused(true);
        window.setTimeout(() => setPaused(document.hidden || !document.hasFocus()), 1200);
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      if (inside(e)) e.preventDefault();
    };
    const onContext = (e: Event) => {
      if (inside(e)) e.preventDefault();
    };
    const sync = () => setPaused(document.hidden || !document.hasFocus());

    document.addEventListener("keydown", onKey, true);
    document.addEventListener("copy", onCopy, true);
    document.addEventListener("cut", onCopy, true);
    document.addEventListener("contextmenu", onContext, true);
    document.addEventListener("dragstart", onContext, true);
    document.addEventListener("selectstart", onContext, true);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("blur", sync);
    window.addEventListener("focus", sync);
    el?.addEventListener("dragstart", stop);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("copy", onCopy, true);
      document.removeEventListener("cut", onCopy, true);
      document.removeEventListener("contextmenu", onContext, true);
      document.removeEventListener("dragstart", onContext, true);
      document.removeEventListener("selectstart", onContext, true);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("blur", sync);
      window.removeEventListener("focus", sync);
      el?.removeEventListener("dragstart", stop);
    };
  }, [ref]);

  React.useEffect(() => onPause?.(paused), [paused, onPause]);
  return paused;
}

/** Visible, repeating watermark for text content (page images carry theirs in the pixels). */
export function TextWatermark({ text }: { text: string }) {
  const url = React.useMemo(() => {
    const safe = text.replace(/[<>&"]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220"><text x="50%" y="50%" text-anchor="middle" font-family="sans-serif" font-size="15" fill="rgba(120,120,120,0.30)" transform="rotate(-24 210 110)">${safe}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }, [text]);
  return <div aria-hidden data-wm className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: url }} />;
}
