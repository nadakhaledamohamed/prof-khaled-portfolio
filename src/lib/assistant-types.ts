/** Shapes shared by the assistant API (server) and its chat UI (client). Keep this file dependency-free. */

export type QuickAction = "about" | "books" | "research" | "latest" | "areas" | "path" | "faq";

export interface BookCardData {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  publisher: string;
  summary: string;
  cover: string;
  href: string;
  /** Present when the book has a protected reader. */
  readHref: string | null;
  related: { id: string; title: string; href: string }[];
}

export type WorkKind = "paper" | "study" | "article" | "course" | "talk" | "video";

export interface WorkCardData {
  kind: WorkKind;
  id: string;
  title: string;
  venue: string;
  year: number | null;
  summary: string;
  href: string;
  external: boolean;
}

export interface PathStep {
  book: BookCardData;
  note: string;
}

export type Block =
  | { type: "text"; text: string }
  | { type: "books"; items: BookCardData[] }
  | { type: "works"; items: WorkCardData[] }
  | { type: "areas"; items: { title: string; description: string; query: string }[] }
  | { type: "path"; title: string; steps: PathStep[] };

export interface Reference {
  n: number;
  kind: "book" | WorkKind | "area" | "page";
  title: string;
  detail: string;
  href: string;
}

export interface AssistantFocus {
  book?: string;
  topic?: string;
}

export interface AssistantReply {
  id: string;
  blocks: Block[];
  references: Reference[];
  suggestions: string[];
  focus: AssistantFocus;
  /** "ai" when a language model composed the wording, otherwise "kb" (answered from the site's own content). */
  source: "kb" | "ai";
}

export interface AssistantRequest {
  locale: "en" | "ar";
  message: string;
  action?: QuickAction;
  focus?: AssistantFocus;
}
