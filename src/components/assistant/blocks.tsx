"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, BookOpen, Bookmark, BookmarkCheck, ChevronRight, Compass } from "lucide-react";
import type { BookCardData, Block, WorkCardData } from "@/lib/assistant-types";
import { cn } from "@/lib/utils";
import type { Bookmark as Saved } from "./use-assistant";
import type { UiStrings } from "./strings";

export interface CardCtx {
  ui: UiStrings;
  isSaved: (href: string) => boolean;
  toggle: (b: Saved) => void;
  ask: (query: string) => void;
  close: () => void;
}

/** Paragraphs + **bold**, nothing else (the engine never emits raw HTML). */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className={i ? "mt-2.5" : undefined}>
          {p.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith("**") ? (
              <strong key={j} className="font-semibold text-foreground">
                {part.slice(2, -2)}
              </strong>
            ) : (
              <React.Fragment key={j}>{part}</React.Fragment>
            ),
          )}
        </p>
      ))}
    </>
  );
}

function SaveButton({ saved, onClick, ui }: { saved: boolean; onClick: () => void; ui: UiStrings }) {
  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? ui.unsave : ui.save}
      title={saved ? ui.unsave : ui.save}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-foreground/[0.06]",
        saved ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

export function BookCard({ book, ctx }: { book: BookCardData; ctx: CardCtx }) {
  const { ui } = ctx;
  const saved = ctx.isSaved(book.href);
  return (
    <motion.article
      whileHover={{ y: -2 }}
      className="group overflow-hidden rounded-2xl border border-foreground/10 bg-background/70 shadow-[0_6px_20px_-12px_rgb(0_0_0/0.25)] transition-shadow hover:shadow-[0_14px_30px_-14px_rgb(0_0_0/0.35)]"
    >
      <div className="flex gap-3.5 p-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={book.cover}
          alt=""
          loading="lazy"
          width={64}
          height={90}
          className="h-[90px] w-16 shrink-0 rounded-md object-cover shadow-md"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1.5">
            <h4 className="font-display text-[0.95rem] font-semibold leading-snug text-foreground">{book.title}</h4>
            <SaveButton saved={saved} ui={ui} onClick={() => ctx.toggle({ href: book.href, title: book.title, kind: "book", detail: [book.year, book.publisher].filter(Boolean).join(" · ") })} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{[book.year, book.publisher].filter(Boolean).join(" · ")}</p>
          {book.summary && <p className="mt-1.5 line-clamp-3 text-[0.8rem] leading-relaxed text-muted-foreground">{book.summary}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-foreground/[0.07] px-3.5 py-2.5">
        <Link href={book.href} onClick={ctx.close} className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90">
          {ui.details}
          <ChevronRight className="size-3 rtl:rotate-180" />
        </Link>
        {book.readHref && (
          <Link href={book.readHref} onClick={ctx.close} className="inline-flex items-center gap-1 rounded-full border border-foreground/15 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-foreground/[0.05]">
            <BookOpen className="size-3" />
            {ui.read}
          </Link>
        )}
      </div>
      {book.related.length > 0 && (
        <div className="border-t border-foreground/[0.07] px-3.5 py-2.5">
          <p className="mb-1.5 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">{ui.related}</p>
          <div className="flex flex-wrap gap-1.5">
            {book.related.map((r) => (
              <Link key={r.id} href={r.href} onClick={ctx.close} className="max-w-full truncate rounded-full bg-foreground/[0.05] px-2.5 py-1 text-[0.72rem] text-foreground/80 transition-colors hover:bg-foreground/10">
                {r.title}
              </Link>
            ))}
          </div>
        </div>
      )}
    </motion.article>
  );
}

export function WorkCard({ work, ctx }: { work: WorkCardData; ctx: CardCtx }) {
  const { ui } = ctx;
  const saved = ctx.isSaved(work.href + "#" + work.id);
  const meta = [ui.kinds[work.kind], work.venue, work.year].filter(Boolean).join(" · ");
  const key = work.href + "#" + work.id;
  const body = (
    <>
      <span className="text-[0.65rem] font-medium uppercase tracking-wider text-primary">{ui.kinds[work.kind]}</span>
      <span className="mt-0.5 block font-display text-[0.9rem] font-semibold leading-snug text-foreground">{work.title}</span>
      <span className="mt-1 block text-xs text-muted-foreground">{meta.replace(`${ui.kinds[work.kind]} · `, "")}</span>
    </>
  );
  return (
    <motion.article whileHover={{ y: -2 }} className="flex items-start gap-2 rounded-2xl border border-foreground/10 bg-background/70 p-3 shadow-[0_6px_20px_-14px_rgb(0_0_0/0.25)]">
      {work.external ? (
        <a href={work.href} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
          {body}
          <ArrowUpRight className="mt-1 inline size-3 text-muted-foreground rtl:-scale-x-100" />
        </a>
      ) : (
        <Link href={work.href} onClick={ctx.close} className="min-w-0 flex-1">
          {body}
        </Link>
      )}
      <SaveButton saved={saved} ui={ui} onClick={() => ctx.toggle({ href: key, title: work.title, kind: work.kind, detail: meta })} />
    </motion.article>
  );
}

export function BlockView({ block, ctx }: { block: Exclude<Block, { type: "text" }>; ctx: CardCtx }) {
  const wrap = "mt-3 space-y-2.5";
  if (block.type === "books") return <div className={wrap}>{block.items.map((b) => <BookCard key={b.id} book={b} ctx={ctx} />)}</div>;
  if (block.type === "works") return <div className={wrap}>{block.items.map((w) => <WorkCard key={w.kind + w.id} work={w} ctx={ctx} />)}</div>;
  if (block.type === "areas")
    return (
      <div className={wrap}>
        {block.items.map((a) => (
          <button key={a.title} type="button" onClick={() => ctx.ask(a.query)} className="group flex w-full items-start gap-3 rounded-2xl border border-foreground/10 bg-background/70 p-3 text-start transition-colors hover:border-primary/40">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Compass className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[0.9rem] font-semibold text-foreground">{a.title}</span>
              <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{a.description}</span>
            </span>
          </button>
        ))}
      </div>
    );
  return (
    <div className="mt-3 rounded-2xl border border-foreground/10 bg-background/50 p-3.5">
      <p className="font-display text-sm font-semibold text-foreground">{block.title}</p>
      <ol className="mt-3 space-y-3">
        {block.steps.map((s, i) => (
          <li key={s.book.id} className="relative ps-9">
            <span className="absolute start-0 top-0 grid size-6 place-items-center rounded-full bg-primary text-[0.7rem] font-semibold text-white">{i + 1}</span>
            {i < block.steps.length - 1 && <span aria-hidden className="absolute start-3 top-7 h-[calc(100%-1rem)] w-px bg-foreground/15" />}
            <p className="mb-2 text-xs leading-relaxed text-muted-foreground">{s.note}</p>
            <BookCard book={s.book} ctx={ctx} />
          </li>
        ))}
      </ol>
    </div>
  );
}
