"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUp, Bookmark, Check, Copy, History, Plus, Share2, Sparkles, Trash2, X } from "lucide-react";
import type { AssistantReply, QuickAction } from "@/lib/assistant-types";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { BlockView, RichText, type CardCtx } from "./blocks";
import { UI } from "./strings";
import { useAssistant, type ChatMessage } from "./use-assistant";

const ACTIONS: QuickAction[] = ["about", "books", "research", "latest", "areas", "path", "faq"];
const ACTION_LABEL: Record<Locale, Record<QuickAction, string>> = {
  en: { about: "Tell me about the author", books: "Explore books", research: "Browse research", latest: "Latest publications", areas: "Knowledge areas", path: "Recommended reading path", faq: "Frequently asked questions" },
  ar: { about: "حدثني عن المؤلف", books: "استكشف الكتب", research: "تصفح الأبحاث", latest: "أحدث المنشورات", areas: "مجالات المعرفة", path: "مسار القراءة المقترح", faq: "الأسئلة الشائعة" },
};
const SUGGESTED: Record<Locale, string[]> = {
  en: ["Recommend a book on metadata", "What is the semantic web?", "Digital libraries research"],
  ar: ["اقترح كتابًا عن الميتاداتا", "ما هو الويب الدلالي؟", "أبحاث المكتبات الرقمية"],
};

function plain(reply: AssistantReply) {
  const out: string[] = [];
  for (const b of reply.blocks) {
    if (b.type === "text") out.push(b.text.replace(/\*\*/g, ""));
    if (b.type === "books") b.items.forEach((x) => out.push(`• ${x.title} — ${location.origin}${x.href}`));
    if (b.type === "works") b.items.forEach((x) => out.push(`• ${x.title} — ${location.origin}${x.href}`));
    if (b.type === "path") b.steps.forEach((s, i) => out.push(`${i + 1}. ${s.book.title} — ${location.origin}${s.book.href}`));
  }
  return out.join("\n");
}

function Typing({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="size-1.5 rounded-full bg-primary/70" animate={{ opacity: [0.25, 1, 0.25], y: [0, -3, 0] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </span>
      {label}
    </div>
  );
}

/** Types text out quickly, then reports completion. Instant when motion is reduced. */
function TypedText({ text, animate, onTick, onDone }: { text: string; animate: boolean; onTick: () => void; onDone: () => void }) {
  const [n, setN] = React.useState(animate ? 0 : text.length);
  React.useEffect(() => {
    if (!animate) {
      onDone();
      return;
    }
    const step = Math.max(2, Math.ceil(text.length / 90));
    const id = setInterval(() => {
      setN((v) => {
        const next = Math.min(text.length, v + step);
        if (next >= text.length) {
          clearInterval(id);
          setTimeout(onDone, 60);
        }
        return next;
      });
      onTick();
    }, 16);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <RichText text={text.slice(0, n)} />;
}

function AssistantMessage({ msg, ctx, onSuggest, onTick, last }: { msg: ChatMessage; ctx: CardCtx; onSuggest: (s: string) => void; onTick: () => void; last: boolean }) {
  const reply = msg.reply!;
  const reduce = useReducedMotion();
  const animate = !!msg.fresh && !reduce;
  const [step, setStep] = React.useState(animate ? 0 : reply.blocks.length);
  const [copied, setCopied] = React.useState(false);
  const ui = ctx.ui;
  const finished = step >= reply.blocks.length;

  const advance = React.useCallback(() => setStep((s) => s + 1), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plain(reply));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  };
  const share = async () => {
    const text = plain(reply);
    if (navigator.share) {
      try {
        await navigator.share({ title: ui.title, text });
        return;
      } catch {
        /* cancelled */
      }
    }
    void copy();
  };

  return (
    <div className="flex gap-2.5">
      <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-white">
        <Sparkles className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 text-[0.875rem] leading-relaxed text-foreground/90">
        {reply.blocks.map((b, i) =>
          i > step ? null : b.type === "text" ? (
            <div key={i} className={i ? "mt-3" : undefined}>
              <TypedText text={b.text} animate={animate && i === step} onTick={onTick} onDone={() => i === step && advance()} />
            </div>
          ) : (
            <BlockMount key={i} active={animate && i === step} onShown={advance} onTick={onTick}>
              <BlockView block={b} ctx={ctx} />
            </BlockMount>
          ),
        )}

        {finished && reply.references.length > 0 && (
          <details className="mt-3 rounded-xl bg-foreground/[0.04] px-3 py-2 text-xs">
            <summary className="cursor-pointer select-none font-medium text-muted-foreground">
              {ui.sources} ({reply.references.length})
            </summary>
            <ol className="mt-2 space-y-1.5">
              {reply.references.map((r) => (
                <li key={r.n} className="flex gap-2">
                  <span className="tabular-nums text-muted-foreground">[{r.n}]</span>
                  <a href={r.href} className="min-w-0 text-foreground/85 underline-offset-2 hover:underline">
                    {r.title}
                    <span className="text-muted-foreground">
                      {" "}
                      — {ui.kinds[r.kind]}
                      {r.detail ? ` · ${r.detail}` : ""}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </details>
        )}

        {finished && (
          <div className="mt-2 flex items-center gap-0.5 text-muted-foreground">
            <button type="button" onClick={copy} aria-label={ui.copy} title={copied ? ui.copied : ui.copy} className="grid size-8 place-items-center rounded-full hover:bg-foreground/[0.06]">
              {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
            </button>
            <button type="button" onClick={share} aria-label={ui.share} title={ui.share} className="grid size-8 place-items-center rounded-full hover:bg-foreground/[0.06]">
              <Share2 className="size-3.5" />
            </button>
          </div>
        )}

        {finished && last && reply.suggestions.length > 0 && (
          <motion.div initial={animate ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }} className="mt-3 flex flex-wrap gap-1.5">
            {reply.suggestions.map((s) => (
              <button key={s} type="button" onClick={() => onSuggest(s)} className="rounded-full border border-primary/25 bg-primary/[0.06] px-3 py-1.5 text-start text-xs text-primary transition-colors hover:bg-primary/[0.12]">
                {s}
              </button>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function BlockMount({ children, active, onShown, onTick }: { children: React.ReactNode; active: boolean; onShown: () => void; onTick: () => void }) {
  React.useEffect(() => {
    if (!active) return;
    const id = setTimeout(onShown, 220);
    onTick();
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}

export function AssistantPanel({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const ui = UI[locale];
  const a = useAssistant(locale);
  const { send } = a;
  const [view, setView] = React.useState<"chat" | "history" | "saved">("chat");
  const [input, setInput] = React.useState("");
  const scroller = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const root = React.useRef<HTMLDivElement>(null);

  const toBottom = React.useCallback(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  React.useEffect(() => {
    field.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !root.current) return;
      const f = root.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], textarea, summary');
      if (!f.length) return;
      const first = f[0];
      const lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  React.useEffect(() => {
    toBottom();
  }, [a.current?.messages.length, a.busy, view, toBottom]);

  const ctx: CardCtx = React.useMemo(
    () => ({
      ui,
      isSaved: (h) => a.bookmarks.some((b) => b.href === h),
      toggle: a.toggleBookmark,
      ask: (q) => void send(q),
      close: onClose,
    }),
    [ui, a.bookmarks, a.toggleBookmark, send, onClose],
  );

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = input.trim();
    if (!v || a.busy) return;
    setInput("");
    setView("chat");
    void a.send(v);
  };

  const messages = a.current?.messages ?? [];
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const labels = ACTION_LABEL[locale];

  const headerBtn = "grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground";

  return (
    <motion.div
      ref={root}
      role="dialog"
      aria-modal="false"
      aria-label={ui.title}
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      style={{ transformOrigin: locale === "ar" ? "bottom right" : "bottom left", background: "color-mix(in srgb, var(--background) 90%, transparent)" }}
      className="glass fixed inset-x-2 bottom-2 top-20 z-[96] flex flex-col overflow-hidden rounded-[1.75rem] shadow-2xl sm:inset-x-auto sm:bottom-24 sm:start-5 sm:top-auto sm:h-[min(680px,calc(100dvh-11rem))] sm:w-[420px]"
    >
      <header className="flex items-center gap-3 border-b border-foreground/[0.08] px-4 py-3">
        <span aria-hidden className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-white shadow-md">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[0.95rem] font-semibold leading-tight text-foreground">{ui.title}</h2>
          <p className="truncate text-[0.7rem] text-muted-foreground">{ui.subtitle}</p>
        </div>
        <button type="button" className={cn(headerBtn, view === "saved" && "text-primary")} aria-label={ui.saved} title={ui.saved} onClick={() => setView(view === "saved" ? "chat" : "saved")}>
          <Bookmark className="size-4" />
        </button>
        <button type="button" className={cn(headerBtn, view === "history" && "text-primary")} aria-label={ui.history} title={ui.history} onClick={() => setView(view === "history" ? "chat" : "history")}>
          <History className="size-4" />
        </button>
        <button type="button" className={headerBtn} aria-label={ui.newChat} title={ui.newChat} onClick={() => (a.open(null), setView("chat"), field.current?.focus())}>
          <Plus className="size-4" />
        </button>
        <button type="button" className={headerBtn} aria-label={ui.close} onClick={onClose}>
          <X className="size-4" />
        </button>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite" aria-busy={a.busy}>
        {view === "history" && (
          <div>
            {a.conversations.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{ui.noHistory}</p>
            ) : (
              <>
                <ul className="space-y-1.5">
                  {a.conversations.map((c) => (
                    <li key={c.id} className="flex items-center gap-1 rounded-xl border border-foreground/10 bg-background/60">
                      <button type="button" onClick={() => (a.open(c.id), setView("chat"))} className="min-w-0 flex-1 px-3 py-2.5 text-start">
                        <span className="block truncate text-sm font-medium text-foreground">{c.title}</span>
                        <span className="text-[0.7rem] text-muted-foreground">{new Date(c.updated).toLocaleDateString(locale)}</span>
                      </button>
                      <button type="button" aria-label={`${ui.delete}: ${c.title}`} onClick={() => a.remove(c.id)} className="grid size-9 place-items-center text-muted-foreground hover:text-foreground">
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={a.clearAll} className="mt-4 text-xs text-muted-foreground underline-offset-2 hover:underline">
                  {ui.clear}
                </button>
              </>
            )}
          </div>
        )}

        {view === "saved" && (
          <div>
            {a.bookmarks.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{ui.noSaved}</p>
            ) : (
              <ul className="space-y-1.5">
                {a.bookmarks.map((b) => (
                  <li key={b.href} className="flex items-center gap-1 rounded-xl border border-foreground/10 bg-background/60">
                    <a href={b.href.split("#")[0]} className="min-w-0 flex-1 px-3 py-2.5">
                      <span className="block truncate text-sm font-medium text-foreground">{b.title}</span>
                      <span className="text-[0.7rem] text-muted-foreground">{[ui.kinds[b.kind], b.detail].filter(Boolean).join(" · ")}</span>
                    </a>
                    <button type="button" aria-label={ui.unsave} onClick={() => a.toggleBookmark(b)} className="grid size-9 place-items-center text-primary">
                      <Bookmark className="size-4 fill-current" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {view === "chat" && messages.length === 0 && (
          <div className="flex min-h-full flex-col justify-center">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <span aria-hidden className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent text-white shadow-lg">
                <Sparkles className="size-5" />
              </span>
              <h3 className="mt-4 font-display text-2xl font-semibold text-foreground">{ui.welcomeTitle}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{ui.welcomeBody}</p>
            </motion.div>
            <div className="mt-6 flex flex-wrap gap-2">
              {ACTIONS.map((act, i) => (
                <motion.button
                  key={act}
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.04 }}
                  onClick={() => a.send("", act, labels[act])}
                  className="rounded-full border border-foreground/12 bg-background/70 px-3.5 py-2 text-start text-[0.8rem] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {labels[act]}
                </motion.button>
              ))}
            </div>
            <p className="mb-2 mt-6 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">{ui.suggested}</p>
            <div className="space-y-1.5">
              {SUGGESTED[locale].map((s) => (
                <button key={s} type="button" onClick={() => void a.send(s)} className="block w-full rounded-xl bg-foreground/[0.04] px-3.5 py-2.5 text-start text-[0.82rem] text-foreground/85 transition-colors hover:bg-foreground/[0.08]">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {view === "chat" && messages.length > 0 && (
          <div className="space-y-5">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-ee-md bg-primary px-3.5 py-2 text-[0.875rem] leading-relaxed text-white">{m.text}</p>
                </div>
              ) : m.role === "error" ? (
                <div key={m.id} className="rounded-xl border border-red-500/30 bg-red-500/[0.07] px-3.5 py-2.5 text-sm text-foreground/85">
                  {m.limited ? ui.limited : ui.error}
                  {!m.limited && m.retry && (
                    <button type="button" onClick={() => void a.send(m.retry!.message, m.retry!.action, m.retry!.message || undefined)} className="ms-2 font-medium text-primary underline-offset-2 hover:underline">
                      {ui.retry}
                    </button>
                  )}
                </div>
              ) : (
                <AssistantMessage key={m.id} msg={m} ctx={ctx} last={m.id === lastAssistant && !a.busy} onSuggest={(s) => void a.send(s)} onTick={toBottom} />
              ),
            )}
            {a.busy && <Typing label={ui.thinking} />}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="border-t border-foreground/[0.08] p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-foreground/12 bg-background/70 py-1.5 ps-3.5 pe-1.5 transition-colors focus-within:border-primary/50">
          <textarea
            ref={field}
            value={input}
            rows={1}
            maxLength={500}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
            }}
            placeholder={ui.placeholder}
            aria-label={ui.placeholder}
            className="max-h-28 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[0.9rem] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button type="submit" disabled={!input.trim() || a.busy} aria-label={ui.send} className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white transition-opacity disabled:opacity-30">
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mt-2 text-center text-[0.65rem] text-muted-foreground">{ui.disclaimer}</p>
      </form>
    </motion.div>
  );
}
