# Research Assistant

A floating assistant (bottom-start corner, English + Arabic/RTL) that answers from the site's own content.

**How it works**
- `src/server/assistant/` — knowledge engine. Builds a search index from `getSiteContent()` (books, publications, articles, courses, videos, focus areas, FAQ), so anything edited in the admin panel is searchable automatically. Quick actions are deterministic; free text goes through intent detection, then bilingual keyword search with Arabic normalisation.
- `src/app/api/assistant/route.ts` — `POST {locale, message, action?, focus?}`; same-origin only, zod-validated, 60 requests / 5 min per IP (shared Postgres counter).
- `src/components/assistant/` — lazy-loaded chat UI (loads only when opened). History and bookmarks live in the visitor's `localStorage`.
- `src/data/assistant.ts` — editable reading paths (book ids; missing ids are skipped).
- `src/lib/assistant-types.ts` — reply contract shared by server and UI.

**Adding a language model / RAG**
Set `OPENAI_API_KEY` (optional `ASSISTANT_MODEL`, `OPENAI_BASE_URL`). `src/server/assistant/ai.ts` then rewrites the lead sentence from the retrieved passages only. To use another provider or a vector store, replace `compose()`/the search in `engine.ts`; the UI and API contract stay the same.

**Growing into a student portal / LMS**
Replies are typed blocks (`books`, `works`, `path`, `areas`), so course recommendations or per-user learning paths are new block types plus engine functions. Per-user history would replace `useAssistant`'s localStorage with an API once accounts exist.
