import type { SiteContent } from "@/content/types";
import { READING_PATHS } from "@/data/assistant";
import { fmt, href, type Locale } from "@/i18n/config";
import type {
  AssistantFocus,
  AssistantReply,
  Block,
  BookCardData,
  QuickAction,
  Reference,
  WorkCardData,
} from "@/lib/assistant-types";
import type { Book } from "@/types";
import { overlap, prepare, search, tokens, type Doc } from "./search";
import { COPY, INTENT_WORDS, type Copy } from "./text";

type Item =
  | { kind: "book"; book: Book }
  | { kind: "work"; work: WorkCardData }
  | { kind: "area"; title: string; description: string }
  | { kind: "faq"; q: string; a: string };

const isExternal = (u: string | null | undefined) => !!u && /^https?:\/\//.test(u);

export function createEngine(content: SiteContent, locale: Locale) {
  const ar = locale === "ar";
  const c: Copy = COPY[locale];
  const t = content[locale];
  const { data } = content;
  const pick = (en: string, a: string) => (ar ? a || en : en || a);
  let refCount = 0;
  const refs: Reference[] = [];

  const bookTitle = (b: Book) => (ar ? b.titleAr || b.title : b.title);
  const addRef = (r: Omit<Reference, "n">) => {
    const found = refs.find((x) => x.href === r.href);
    if (found) return found.n;
    refs.push({ ...r, n: ++refCount });
    return refCount;
  };

  const sortedBooks = [...data.books].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  function related(book: Book, limit = 3) {
    const text = (b: Book) => `${b.title} ${b.titleAr ?? ""} ${b.summaryEn} ${b.summaryAr}`;
    return data.books
      .filter((b) => b.id !== book.id)
      .map((b) => ({ b, s: overlap(text(book), text(b)) }))
      .sort((x, y) => y.s - x.s)
      .slice(0, limit)
      .filter((x) => x.s > 0)
      .map((x) => x.b);
  }

  function bookCard(b: Book): BookCardData {
    const link = href(locale, `/books/${b.id}`);
    addRef({ kind: "book", title: bookTitle(b), detail: [b.year, pick(b.publisher, b.publisherAr)].filter(Boolean).join(" · "), href: link });
    return {
      id: b.id,
      title: bookTitle(b),
      authors: pick(b.authorsEn, b.authorsAr),
      year: b.year,
      publisher: pick(b.publisher, b.publisherAr),
      summary: pick(b.summaryEn, b.summaryAr),
      cover: b.cover,
      href: link,
      readHref: b.pdf || b.ebook ? href(locale, `/books/${b.id}/read`) : null,
      related: related(b).map((r) => ({ id: r.id, title: bookTitle(r), href: href(locale, `/books/${r.id}`) })),
    };
  }

  function workCard(w: WorkCardData): WorkCardData {
    addRef({ kind: w.kind, title: w.title, detail: [w.venue, w.year].filter(Boolean).join(" · "), href: w.href });
    return w;
  }

  const works: WorkCardData[] = [
    ...data.publications.map((p): WorkCardData => ({
      kind: p.kind,
      id: p.id,
      title: pick(p.title, p.titleAr),
      venue: pick(p.venue, p.venueAr),
      year: p.year,
      summary: ar ? p.abstractAr.slice(0, 220) : "",
      href: href(locale, `/publications/${p.id}`),
      external: false,
    })),
    ...data.articles.map((a): WorkCardData => ({
      kind: "article",
      id: a.id,
      title: pick(a.titleEn, a.titleAr),
      venue: pick(a.venueEn, a.venueAr),
      year: Number(a.date.slice(0, 4)) || null,
      summary: pick(a.summaryEn, a.summaryAr),
      href: href(locale, `/articles/${a.id}`),
      external: false,
    })),
    ...data.talks.map((x): WorkCardData => ({
      kind: x.track === "course" ? "course" : "talk",
      id: x.id,
      title: pick(x.titleEn, x.titleAr),
      venue: pick(x.eventEn, x.eventAr),
      year: null,
      summary: pick(x.summaryEn, x.summaryAr),
      href: href(locale, "/talks"),
      external: false,
    })),
    ...data.videos.map((v): WorkCardData => ({
      kind: "video",
      id: v.id,
      title: pick(v.titleEn, v.titleAr),
      venue: pick(v.eventEn, v.eventAr),
      year: Number(v.date.slice(0, 4)) || null,
      summary: pick(v.summaryEn, v.summaryAr),
      href: isExternal(v.link) ? v.link : href(locale, "/videos"),
      external: isExternal(v.link),
    })),
  ];

  const docs: Doc<Item>[] = [
    ...data.books.map((b): Doc<Item> => ({
      key: `b:${b.id}`,
      title: `${b.title} ${b.titleAr ?? ""}`,
      body: `${b.summaryEn} ${b.summaryAr}`,
      meta: `${b.authorsEn} ${b.authorsAr} ${b.publisher} ${b.year ?? ""} ${b.isbn} book كتاب`,
      item: { kind: "book", book: b },
    })),
    ...works.map((w): Doc<Item> => {
      const raw =
        data.publications.find((p) => p.id === w.id) ??
        data.articles.find((a) => a.id === w.id) ??
        data.talks.find((x) => x.id === w.id) ??
        data.videos.find((v) => v.id === w.id);
      const other = raw ? JSON.stringify(raw).slice(0, 1800) : "";
      return { key: `w:${w.kind}:${w.id}`, title: w.title, body: `${w.summary} ${other}`, meta: `${w.venue} ${w.year ?? ""}`, item: { kind: "work", work: w } };
    }),
    ...t.research.areas.map((a): Doc<Item> => ({
      key: `a:${a.title}`,
      title: a.title,
      body: a.description,
      item: { kind: "area", title: a.title, description: a.description },
    })),
    ...c.faq.map((f): Doc<Item> => ({ key: `f:${f.q}`, title: f.q, body: f.a, meta: f.keys, item: { kind: "faq", q: f.q, a: f.a } })),
  ];
  const index = prepare(docs);

  const reply = (blocks: Block[], suggestions: string[], focus: AssistantFocus = {}, extra?: Partial<AssistantReply>): AssistantReply => ({
    id: Math.random().toString(36).slice(2, 10),
    blocks,
    references: refs,
    suggestions: suggestions.slice(0, 4),
    focus,
    source: "kb",
    ...extra,
  });

  const actionLabels = (list: QuickAction[]) => list.map((a) => c.actions[a]);
  const text = (s: string): Block => ({ type: "text", text: s });

  function about(): AssistantReply {
    const paras = (t.about as { paragraphs?: string[] }).paragraphs ?? [];
    const m = (id: string) => data.metrics.find((x) => x.id === id)?.value ?? 0;
    addRef({ kind: "page", title: t.about.title, detail: t.profile.name, href: href(locale, "/#about") });
    const lines = [
      `**${t.profile.name}** — ${t.profile.role}, ${t.profile.affiliation}.`,
      paras.slice(0, 2).join("\n\n"),
      fmt(c.metrics, { books: data.books.length, citations: m("citations"), h: m("h-index") }),
      t.awards.items.length ? fmt(c.awards, { n: t.awards.items.length }) : "",
    ].filter(Boolean);
    return reply([text(c.aboutIntro), text(lines.join("\n\n"))], actionLabels(["books", "areas", "research", "path"]));
  }

  function books(): AssistantReply {
    const top = sortedBooks.slice(0, 9);
    return reply(
      [text(fmt(c.booksIntro, { n: data.books.length })), { type: "books", items: top.map(bookCard) }],
      actionLabels(["path", "research", "areas"]),
    );
  }

  function research(): AssistantReply {
    const top = [...data.publications].sort((a, b) => b.citations - a.citations).slice(0, 6);
    const items = top.map((p) => workCard(works.find((w) => w.id === p.id && (w.kind === "paper" || w.kind === "study"))!));
    return reply([text(fmt(c.researchIntro, { n: items.length })), { type: "works", items }], actionLabels(["latest", "areas", "books"]));
  }

  function latest(): AssistantReply {
    const items = works
      .filter((w) => w.kind === "paper" || w.kind === "study" || w.kind === "article")
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
      .slice(0, 6)
      .map(workCard);
    return reply([text(c.latestIntro), { type: "works", items }], actionLabels(["research", "books", "areas"]));
  }

  function areas(): AssistantReply {
    return reply(
      [text(c.areasIntro), { type: "areas", items: t.research.areas.map((a) => ({ title: a.title, description: a.description, query: a.title })) }],
      actionLabels(["books", "research", "path"]),
    );
  }

  function path(): AssistantReply {
    const def = READING_PATHS[0];
    const blocks: Block[] = [text(c.pathIntro)];
    const paths = READING_PATHS.map((p) => ({
      p,
      steps: p.steps.flatMap((s) => {
        const b = data.books.find((x) => x.id === s.book);
        return b ? [{ b, note: ar ? s.noteAr : s.noteEn }] : [];
      }),
    })).filter((x) => x.steps.length);
    for (const { p, steps } of paths.length ? paths : [{ p: def, steps: [] }]) {
      if (!steps.length) continue;
      blocks.push({ type: "path", title: ar ? p.titleAr : p.titleEn, steps: steps.map((s) => ({ book: bookCard(s.b), note: s.note })) });
      blocks.splice(blocks.length - 1, 0, text(ar ? p.introAr : p.introEn));
    }
    return reply(blocks, actionLabels(["books", "research", "faq"]));
  }

  function faq(): AssistantReply {
    return reply([text(c.faqIntro)], c.faq.map((f) => f.q));
  }

  function bookDetail(b: Book, withMore = false): AssistantReply {
    const card = bookCard(b);
    const blocks: Block[] = [text(withMore ? (card.related.length ? c.more : c.noRelated) : c.foundBook)];
    if (withMore) {
      const rel = (card.related.length ? related(b, 3) : sortedBooks.filter((x) => x.id !== b.id).slice(0, 3)).map(bookCard);
      blocks.push({ type: "books", items: rel });
    } else {
      blocks.push({ type: "books", items: [card] });
      if (card.readHref) blocks.push(text(c.readable));
    }
    return reply(blocks, [card.related[0] ? `${ar ? "المزيد مثل" : "More like"} ${card.title}` : c.actions.books, ...actionLabels(["path", "research"])], { book: b.id });
  }

  function fromSearch(q: string): AssistantReply {
    const hits = search(index, q, 12);
    if (!hits.length) {
      return reply([text(c.nothing)], [...actionLabels(["books", "research", "areas"]), ...c.defaults.slice(0, 1)]);
    }
    const top = hits[0];
    const strong = top.score >= 9;
    if (strong && top.doc.item.kind === "faq") return reply([text(top.doc.item.a)], actionLabels(["faq", "books", "about"]));
    if (strong && top.doc.item.kind === "book") return bookDetail(top.doc.item.book);

    const bookHits = hits.filter((h) => h.doc.item.kind === "book").slice(0, 3).map((h) => (h.doc.item as { book: Book }).book);
    const workHits = hits.filter((h) => h.doc.item.kind === "work").slice(0, 4).map((h) => (h.doc.item as { work: WorkCardData }).work);
    const areaHit = hits.find((h) => h.doc.item.kind === "area")?.doc.item as { title: string; description: string } | undefined;
    const blocks: Block[] = [text(fmt(c.found, { q: q.trim().slice(0, 80) }))];
    if (areaHit) {
      addRef({ kind: "area", title: areaHit.title, detail: "", href: href(locale, "/#research") });
      blocks.push(text(`**${areaHit.title}** — ${areaHit.description}`));
    }
    if (bookHits.length) blocks.push({ type: "books", items: bookHits.map(bookCard) });
    if (workHits.length) blocks.push({ type: "works", items: workHits.map(workCard) });
    if (blocks.length === 1) return reply([text(c.nothing)], actionLabels(["books", "research", "areas"]));
    return reply(blocks, [...actionLabels(["path", "latest"]), ...(bookHits[0] ? [`${ar ? "المزيد مثل" : "More like"} ${bookTitle(bookHits[0])}`] : [])], bookHits[0] ? { book: bookHits[0].id, topic: q } : { topic: q });
  }

  const intentIn = (msg: string): QuickAction | "greet" | "thanks" | "more" | null => {
    const words = tokens(msg);
    if (!words.length) return null;
    for (const [name, list] of Object.entries(INTENT_WORDS) as [QuickAction | "greet" | "thanks" | "more", string][]) {
      const set = new Set(tokens(list, true));
      if (words.every((w) => set.has(w) || STOPISH.has(w)) && words.some((w) => set.has(w))) return name;
    }
    return null;
  };
  const STOPISH = new Set(["my", "all", "your", "our", "us"]);

  /** Answers a message. Quick actions are deterministic; free text goes through intent detection, then search. */
  function answer(message: string, action: QuickAction | undefined, focus: AssistantFocus | undefined): AssistantReply {
    const run: Record<QuickAction, () => AssistantReply> = { about, books, research, latest, areas, path, faq };
    if (action && run[action]) return run[action]();
    const msg = message.trim();
    const moreLike = msg.match(/^(?:more like|المزيد مثل)\s+(.+)$/i);
    if (moreLike) {
      const hit = search(index, moreLike[1], 3).find((h) => h.doc.item.kind === "book");
      if (hit) return bookDetail((hit.doc.item as { book: Book }).book, true);
    }
    const intent = intentIn(msg);
    if (intent === "greet") return reply([text(c.hello)], actionLabels(["about", "books", "path", "research"]));
    if (intent === "thanks") return reply([text(c.thanks)], actionLabels(["books", "research", "faq"]));
    if (intent === "more") {
      const b = focus?.book ? data.books.find((x) => x.id === focus.book) : undefined;
      if (b) return bookDetail(b, true);
      return books();
    }
    if (intent) return run[intent]();
    return fromSearch(msg);
  }

  return { answer, welcome: () => reply([text(c.hello)], actionLabels(["about", "books", "research", "path"])), copy: c, refs };
}
