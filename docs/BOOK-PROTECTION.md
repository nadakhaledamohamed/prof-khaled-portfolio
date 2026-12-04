# How the books are protected

Visitors read books **anonymously** (no accounts). Only `/admin` needs a login.

## What changed

| Before | Now |
| --- | --- |
| Book PDF and e-book JSON sat in `public/content/` – anyone could open or download the file by URL. | Moved to `private/books/` (no URL). Admin-uploaded PDFs on Vercel Blob are read **by the server only**. |
| The reader was a browser PDF frame plus an "Open PDF" button (a download). | Pages are drawn on a `<canvas>` from watermarked JPEGs. There is no file URL and no download link. |
| The e-book JSON (whole book) was fetched in one request. | Text is delivered **one section at a time**; search runs on the server. |
| Page data contained the real file path. | Public pages only learn *whether* a book is readable (`getSiteContent` replaces the path with `"protected"`). Admin still sees real values. |

## The mechanisms

1. **Private storage** – `private/books/*` is outside `public/`. `src/server/reader/source.ts` resolves a book's file on the server only (path-traversal guard, Blob host allow-list).
2. **Server-side rendering** – `mupdf` (PDF → pixels) and `sharp` (watermark + JPEG) in `src/server/reader/render.ts`. One page per request, 1000 px wide.
3. **Visible watermark baked into the pixels** – `READER <visitor-id> - <IP> - <UTC time>`, repeated diagonally. It cannot be removed with DevTools because it is part of the image. Drawn from a built-in pixel font (no fonts needed on Vercel).
4. **Reading session** – `POST /api/books/:id/open` sets a signed, `HttpOnly`, `SameSite=Strict` cookie (20 min, one book). Page requests without it get 401.
5. **Only the site's own script may call the API** – requires `X-Reader: 1`, `Sec-Fetch-Site: same-origin`, `Sec-Fetch-Dest: empty`, matching `Origin`. Plain `<img>`, `<iframe>`, links, other websites and bare `curl` get 403.
6. **Rate limit / anti-scraping** – per visitor 90 and per IP 240 pages / 5 min, counted in Postgres (`web_reader_hits`, shared by every server instance). Over quota → 429. Fails closed if the database is down.
7. **No caching, no indexing** – `Cache-Control: private, no-store`, `X-Robots-Tag: noindex`, `robots.txt` disallows, the `/read` page has `noindex`, and it is removed from the sitemap.
8. **Browser deterrents** (`src/components/pages/protected.tsx`) – no right-click, drag, selection, copy/cut, Ctrl/Cmd + S/P/C/A/U, F12; content blurs when the tab/window loses focus or PrintScreen is pressed; printing shows a notice instead of the book; pages are unloaded from memory when far off-screen.

## Honest limits

- **Nothing can stop a photo of the screen or a screenshot.** The watermark is the deterrent and the trace (it identifies the session and IP).
- Browser-side blocking (item 8) can be bypassed by a technical user. The real protection is server-side (items 1–7). Developer-tools *detection* was deliberately **not** added: it is unreliable and blocks legitimate readers.
- Without accounts, the watermark identifies a session and an IP address, not a person. The IP is personal data – keep it in mind for your privacy notice.
- A very slow scraper (under the quota) can still collect pages over many hours; the watermark makes that traceable but not impossible. Text of a page can be recovered with OCR.
- E-book text must reach the browser as text to be shown, so DevTools can read the *current section* (only that). It carries a visible watermark, not an invisible one.
- Book **covers and figures** stay public (they are needed to display the site).
- Book PDFs uploaded through the admin go to a **public** Vercel Blob URL. That URL is never put in a page or API response, but anyone who learns it can open it. For full protection use a *private* Blob store.

## Things only you can do

- **The GitHub repo is public and the old files are in its history.** Moving them does not remove them from earlier commits. Make the repository **private**, and (optionally) purge history with `git filter-repo` for `public/content/99a49e48c60d073c7c0cdb20d87c7d98.pdf` and `d56e05701371b6acf9c057778938af48.json`. Other PDFs in `public/content/` (gallery, talks, publications) are not covered by this change and remain downloadable.
- `DATABASE_URL` and `ADMIN_SESSION_SECRET` must be set on Vercel (they already are for the admin panel).
