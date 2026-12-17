# AGENTS.md — Operational Rules for Coding Agents

## Session Startup Protocol
1. Read `MEMORY.md`, `PRD.md`, and `TASKS.md` before editing any code.
2. Check `.env.example` and verify `.env.local` contains `HINDSIGHT_API_KEY`, `GROQ_API_KEY`, and the 6 `NEXT_PUBLIC_FIREBASE_*` keys before running live end-to-end checks.

## Mandatory Tech Stack & Banned Patterns
- **Framework:** Next.js 16.5+ (App Router, TypeScript, Turbopack) + React 19.3+. Keep `devIndicators` enabled in `next.config.ts`.
- **Styling:** Tailwind CSS v4 (`@theme inline`, `@tailwindcss/postcss`) + shadcn/ui CLI v4 (`sonner` for toasts, `@base-ui/react` primitives without `asChild`).
- **Auth & Database:** Firebase Auth + Cloud Firestore (`firebase@13.5.1` modular imports in `src/lib/firebase.ts` and `src/lib/firestore-service.ts`), protected by `firestore.rules`. SQLite/Drizzle has been retired.
- **Memory:** `@vectorize-io/hindsight-client` (`https://api.hindsight.ai`) strictly inside `/api/*` routes. Never expose `HINDSIGHT_API_KEY` or `GROQ_API_KEY` to the browser.
- **LLM & Cache-First:** Vercel AI SDK (`ai` + `@ai-sdk/groq`). Never fire Groq or Hindsight `reflect` on `/` or `/proposal/[id]` page reloads when cached data exists in Firestore.
- **Document Parsing & Export:** `unpdf` (PDF), `mammoth` (DOCX), `papaparse` + `exceljs` (CSV/XLSX), `jszip` (ZIP), `docx` (Word export).

## Verification & Documentation Rules
- Never hardcode API keys or commit `.env.local`.
- Run `npx tsc --noEmit` and `npm run build` after changes.
- Update `MEMORY.md` and `TASKS.md` after every completed milestone.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
