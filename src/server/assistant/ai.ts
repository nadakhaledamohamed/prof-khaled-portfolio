import type { AssistantReply, Block } from "@/lib/assistant-types";

/**
 * Optional language-model layer. Off unless OPENAI_API_KEY is set. The model never answers from its
 * own knowledge: it only rephrases the lead text using the passages the knowledge base retrieved, so
 * replies stay grounded in the archive. To plug in a different provider or a vector store, replace
 * `compose` — the rest of the assistant does not change.
 */
export const aiEnabled = () => !!process.env.OPENAI_API_KEY;

function context(blocks: Block[]) {
  const lines: string[] = [];
  for (const b of blocks) {
    if (b.type === "text") lines.push(b.text);
    if (b.type === "books") for (const x of b.items) lines.push(`Book: ${x.title} (${x.year ?? "n.d."}). ${x.summary.slice(0, 400)}`);
    if (b.type === "works") for (const x of b.items) lines.push(`${x.kind}: ${x.title} — ${x.venue} ${x.year ?? ""}. ${x.summary.slice(0, 240)}`);
  }
  return lines.join("\n").slice(0, 6000);
}

export async function compose(question: string, locale: "en" | "ar", base: AssistantReply): Promise<AssistantReply> {
  if (!aiEnabled() || base.blocks.every((b) => b.type !== "books" && b.type !== "works")) return base;
  try {
    const res = await fetch(`${process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: process.env.ASSISTANT_MODEL ?? "gpt-4o-mini",
        temperature: 0.3,
        max_tokens: 220,
        messages: [
          {
            role: "system",
            content: `You are a research assistant for an academic's archive. Answer in ${locale === "ar" ? "Arabic" : "English"} in at most three sentences, using ONLY the context. If the context does not answer, say so briefly. Never invent titles, dates or numbers.`,
          },
          { role: "user", content: `Context:\n${context(base.blocks)}\n\nQuestion: ${question.slice(0, 500)}` },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return base;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) return base;
    const rest = base.blocks.filter((b, i) => !(i === 0 && b.type === "text"));
    return { ...base, blocks: [{ type: "text", text }, ...rest], source: "ai" };
  } catch {
    return base;
  }
}
