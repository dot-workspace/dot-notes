# Dot Notes

Smart Study & Work Notes + AI PDF/Meeting Studio built on the Dot Workspace platform (₹0 free-tier stack).

## Features (MVP)
- **Built for Students & Employees:** Organized folders (`Study`, `Work`, `Meetings`, `Personal`), tags, pinning, archiving, and instant search (`Ctrl+K`).
- **Markdown Editor + Interactive Checklists:** Write, Split, or Preview mode with clickable `- [ ]` checklists, Lecture & Meeting MoM templates, Markdown `.md` export, and clean Print-to-PDF.
- **100% Private Browser PDF Import:** Drop any lecture PDF or office document to extract text locally with `pdfjs-dist` (files never leave your browser).
- **1-Click Dobal AI Actions:**
  - *Study:* Summarize, Key Notes & Formulas, Interactive 5 Study Flashcards, Explain Simply.
  - *Work:* Minutes of Meeting (MoM) & Action Items, Follow-up Email draft, Polish & Structure, Executive Brief.
  - Plus floating `<dot-ask-dobal app="dot-notes">` with live active note context.
- **Dot ID & Optional Cloud Sync:** Works offline-first in `localStorage`, and syncs notes across devices when signed in with Dot ID + Supabase (`supabase/dot-notes.sql`).

## Local Development (Node 22)
```bash
NPM_TOKEN=$(gh auth token) npm install
npm run dev
```

## Hosting (Vercel)
1. Import `dot-workspace/dot-notes` into Vercel (URL: `https://dot-notes.vercel.app`).
2. Add Environment Variables:
   - `NPM_TOKEN` — GitHub classic PAT with `read:packages` (required for `@dot-workspace/*`).
   - *(Optional for cross-device cloud sync)* `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (same Supabase project as Dobal; run `supabase/dot-notes.sql` once in Supabase SQL Editor).
