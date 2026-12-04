import { NextResponse } from "next/server";
import { bookFileRef } from "@/server/reader/source";
import { PRIVATE_HEADERS, RETRY_AFTER, allow, clientIp, isTrustedFetch, readSession } from "@/server/reader/guard";
import { renderPage } from "@/server/reader/render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string; n: string }> };

/** One page of a protected PDF as a watermarked JPEG. The original file is never sent. */
export async function GET(request: Request, { params }: Ctx) {
  const { id, n } = await params;
  const deny = (status: number, error: string, extra: Record<string, string> = {}) =>
    NextResponse.json({ error }, { status, headers: { ...PRIVATE_HEADERS, ...extra } });

  if (!isTrustedFetch(request)) return deny(403, "Not allowed.");
  const session = await readSession(request, id);
  if (!session) return deny(401, "Session expired.");

  const ref = await bookFileRef(id, "pdf");
  if (!ref) return deny(404, "Not found.");

  const ip = clientIp(request);
  try {
    if (!(await allow(session, ip))) return deny(429, "Too many requests.", { "Retry-After": RETRY_AFTER });

    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const label = `READER ${session.vid} - ${ip} - ${stamp} UTC`;
    const jpeg = await renderPage(ref, Number.parseInt(n, 10), label);
    if (!jpeg) return deny(404, "No such page.");
    return new NextResponse(new Uint8Array(jpeg), { headers: { ...PRIVATE_HEADERS, "Content-Type": "image/jpeg" } });
  } catch (error) {
    console.error("[reader] page failed:", error instanceof Error ? error.message : error);
    return deny(503, "Unavailable.");
  }
}
