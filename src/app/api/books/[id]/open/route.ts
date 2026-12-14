import { NextResponse } from "next/server";
import { bookFileRef } from "@/server/reader/source";
import { PRIVATE_HEADERS, READER_COOKIE, allow, clientIp, isTrustedFetch, readSession, startSession } from "@/server/reader/guard";
import { outlineToc, pageInfo } from "@/server/reader/render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Starts (or renews) a reading session and tells the reader how many pages the book has. */
export async function POST(request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isTrustedFetch(request)) return NextResponse.json({ error: "Not allowed." }, { status: 403, headers: PRIVATE_HEADERS });

  const ref = await bookFileRef(id, "pdf");
  if (!ref) return NextResponse.json({ error: "Not found." }, { status: 404, headers: PRIVATE_HEADERS });

  const session = await startSession(id, await readSession(request, id));
  try {
    if (!(await allow({ vid: session.vid, book: id }, clientIp(request), 1))) {
      return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { ...PRIVATE_HEADERS, "Retry-After": "300" } });
    }
    const info = await pageInfo(ref);
    const res = NextResponse.json({ ...info, toc: await outlineToc(ref) }, { headers: PRIVATE_HEADERS });
    res.cookies.set(READER_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/books",
      maxAge: session.maxAge,
    });
    return res;
  } catch (error) {
    console.error("[reader] open failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Unavailable." }, { status: 503, headers: PRIVATE_HEADERS });
  }
}
