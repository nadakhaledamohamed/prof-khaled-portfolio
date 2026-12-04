import { NextResponse } from "next/server";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { getSiteContent } from "@/server/content";
import { createEngine } from "@/server/assistant/engine";
import { compose } from "@/server/assistant/ai";
import { clientIp, RETRY_AFTER, rateLimit } from "@/server/reader/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const body = z.object({
  locale: z.string().refine(isLocale),
  message: z.string().max(500).default(""),
  action: z.enum(["about", "books", "research", "latest", "areas", "path", "faq"]).optional(),
  focus: z.object({ book: z.string().max(80).optional(), topic: z.string().max(200).optional() }).optional(),
});

const HEADERS = { "Cache-Control": "private, no-store" };
const LIMIT_PER_WINDOW = 60;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: HEADERS });
  }
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.message.trim() && !parsed.data.action)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: HEADERS });
  }
  try {
    if (!(await rateLimit(`assistant:${clientIp(request)}`, LIMIT_PER_WINDOW))) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { ...HEADERS, "Retry-After": RETRY_AFTER } });
    }
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: HEADERS });
  }
  const { locale, message, action, focus } = parsed.data as z.infer<typeof body> & { locale: "en" | "ar" };
  const content = await getSiteContent();
  const engine = createEngine(content, locale);
  const base = engine.answer(message, action, focus);
  const final = action ? base : await compose(message, locale, base);
  return NextResponse.json(final, { headers: HEADERS });
}
