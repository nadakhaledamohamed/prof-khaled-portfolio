/** Language-aware (English + Arabic) keyword search over the site's content. No external services. */

const STOP = new Set(
  ("a an and are as at be by for from how i in is it me of on or please show tell that the this to what which with you your " +
    "about any can do does give find want need some " +
    "في من الى على عن هل ما ماذا كيف هذا هذه ان او و مع اريد ابحث لي لو كل بعض").split(" "),
);

export function norm(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stem(token: string) {
  let t = token;
  if (t.startsWith("وال") && t.length > 5) t = t.slice(3);
  else if (t.startsWith("ال") && t.length > 4) t = t.slice(2);
  if (/^[a-z]+$/.test(t) && t.length > 4) t = t.replace(/(ies|es|s|ing)$/, (m) => (m === "ies" ? "y" : ""));
  return t;
}

export function tokens(input: string, keepStop = false) {
  return norm(input)
    .split(" ")
    .filter((t) => t && (keepStop || !STOP.has(t)))
    .map(stem)
    .filter((t) => t.length > 1 || /\d/.test(t));
}

export interface Doc<T = unknown> {
  key: string;
  title: string;
  body: string;
  /** Extra weighted words (authors, venue, keywords). */
  meta?: string;
  item: T;
}

interface Prepared<T> {
  doc: Doc<T>;
  title: string[];
  body: string[];
  meta: string[];
  phrase: string;
}

export function prepare<T>(docs: Doc<T>[]): Prepared<T>[] {
  return docs.map((doc) => ({
    doc,
    title: tokens(doc.title, true),
    body: tokens(doc.body, true),
    meta: tokens(doc.meta ?? "", true),
    phrase: norm(doc.title),
  }));
}

const has = (list: string[], q: string) => list.some((w) => w === q || (q.length > 3 && (w.startsWith(q) || q.startsWith(w) && w.length > 3)));

export function search<T>(index: Prepared<T>[], query: string, limit = 8) {
  const q = tokens(query);
  if (!q.length) return [];
  const phrase = norm(query);
  const scored = index.map((p) => {
    let score = 0;
    let matched = 0;
    for (const w of q) {
      let s = 0;
      if (has(p.title, w)) s = 6;
      else if (has(p.meta, w)) s = 3.5;
      else if (has(p.body, w)) s = 1.6;
      if (s) matched++;
      score += s;
    }
    if (!matched) return { doc: p.doc, score: 0 };
    score *= 0.6 + 0.4 * (matched / q.length);
    if (phrase.length > 3 && p.phrase.includes(phrase)) score += 8;
    return { doc: p.doc, score };
  });
  return scored
    .filter((r) => r.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Words shared by two texts, used for "related" suggestions. */
export function overlap(a: string, b: string) {
  const sa = new Set(tokens(a));
  let n = 0;
  for (const t of new Set(tokens(b))) if (sa.has(t) && t.length > 3) n++;
  return n;
}
