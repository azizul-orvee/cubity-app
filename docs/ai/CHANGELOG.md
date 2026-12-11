# Changelog

Engineering history, newest first. Every AI tool and human adds an entry here after each change. The plain-language, user-facing product log lives at the bottom of `docs/APP.md` and is kept in step with this one.

## 2026-12-11 — PDFs survive text the font cannot encode
**Type:** fix
**Tool:** Claude Code
**What changed:**
- `src/lib/pdf.ts`: new `printableText()` and `printable()`. Each builder (`buildClientStatementPdf`, `buildOutstandingSummaryPdf`, `buildInvoicePdf`) passes its incoming records through `printable()` right after embedding the fonts, so every string is cleaned once before any measuring or drawing. Cleaning: NFC, drop `\p{Cf}` (zero-width and direction marks, BOM), collapse whitespace/control characters to one space, map `‐‑‒−` to `-` and `৳` to `Tk`, and replace anything not in the font's own `getCharacterSet()` with `?`
- `src/app/receivables/clients/[id]/statement/route.ts`: `clientPdfFilename` builds the slug from ASCII letters and digits only (accents are folded with NFKD first). It used to keep any `\p{L}`, and a non-Latin letter in a `Content-Disposition` header makes `new Response` throw
- Docs: `docs/APP.md` (PDFs section, changelog), `docs/ai/STATUS.md`, `docs/ai/DECISIONS.md`, `CLAUDE.md` (PDFs section)
**Why:** `/invoices/<id>/pdf` returned an empty 500 on production for one invoice. A service line pasted from a chat app began with U+200E (left-to-right mark). Helvetica is WinAnsi-only and pdf-lib throws `WinAnsi cannot encode` from `widthOfTextAtSize`, which took down the whole route. The same would have happened on the due statement and the outstanding summary for any such character, a line break, a tab, or Bangla text.
**Notes / gotchas:** Not live until pushed. Production data was not touched; the stored line still has the invisible character, and it is harmless now. Bangla still cannot be printed (it shows as `?`); that needs an embedded Bangla font and text shaping, which pdf-lib does not do. Checked on the local dev server with invoice `zztestcharsinv` and client `zztestcharsclient` (+1 entry) in `cubity_dev` carrying U+200E, U+200B, Bangla, `৳`, an emoji, a tab, and line breaks: all three PDFs returned 200 and read correctly. Both rows were deleted afterwards (counts back to 8 invoices / 60 lines / 51 clients / 117 entries) and `.next/dev/cache/fetch-cache` was cleared.

## 2026-11-30 — Backup workflow keeps itself enabled
**Type:** config
**Tool:** Claude Code
**What changed:**
- GitHub disabled `Database backup` (`disabled_inactivity`: 60 days without a commit). Re-enabled with `gh workflow enable db-backup.yml`; last successful run was 2026-11-30 02:28 UTC
- `.github/workflows/db-backup.yml`: new `keepalive` job (`permissions: actions: write`) that calls `PUT repos/{repo}/actions/workflows/db-backup.yml/enable` with `github.token` on every run. Separate job so a failed backup doesn't skip it
- Docs: `docs/APP.md` (Daily backup section, changelog), `docs/ai/STATUS.md`
**Why:** The repo can go months without code changes, and the backup silently stopped once already.
**Notes / gotchas:** The keepalive only takes effect after this file is committed and pushed to `main`. Changed with the user's OK (the workflow file is on the "ask first" list).

## 2026-09-30 — Letterhead on every PDF page
**Type:** style
**Tool:** Claude Code
**What changed:**
- `src/lib/pdf.ts`: `buildClientStatementPdf`, `buildOutstandingSummaryPdf`, and `buildInvoicePdf` each define a local `nextPage()` that adds a page and draws `drawLetterhead` with the same title and meta line. All 9 page breaks use it (before, continuation pages had only the 5pt teal strip or nothing). The unused `height` locals were dropped
- Docs: `docs/APP.md` (PDFs section, changelog)
**Why:** User wanted the header on page 2 and later pages.
**Notes / gotchas:** Checked by inserting a 40-line invoice (`zztestpagesinv`) and a 50-entry client (`zztestpagesclient`) in `cubity_dev`, rendering both 3-page PDFs, then deleting both rows (counts back to 6 invoices / 10 clients). The contact footer is still drawn only on the last page.

## 2026-09-30 — Invoice PDF amount-due box trimmed
**Type:** style
**Tool:** Claude Code
**What changed:**
- `src/lib/pdf.ts` `buildInvoicePdf`: the top-right amount-due box no longer draws Total amount / Discount / After discount; it lists each receipt date + amount, then Paid (amount now bold). Box height is `94 + payments.length * 14` and no longer depends on the discount
- Docs: `docs/APP.md` (screen table, PDFs section, changelog)
**Why:** Those totals already appear in the block under the particulars; the user wanted no duplication.
**Notes / gotchas:** Checked by rendering `CC420-2609-C03` from the local dev server. The due statement's OUTSTANDING box is unchanged.

## 2026-09-28 — Fake-data seed for the local database
**Type:** config
**Tool:** Claude Code
**What changed:**
- `scripts/seed.mjs` + `npm run db:seed` (`node --env-file=.env`): wipes every table in `cubity_dev` and inserts 10 clients covering each status (overdue, upcoming, unscheduled, settled, credit, 90+ aging), a discount, a voided payment with its `ClientEvent`, 8 services, 6 invoices (unpaid / partial / paid, one discounted) and one invoice linked to a client and pushed to its ledger. Dates are relative to today in `Asia/Dhaka`
- Refuses to run if `DATABASE_URL` contains `neon.tech` or `VERCEL` is set
- Docs: `CLAUDE.md`, `README.md`, `docs/APP.md`, `docs/ai/PROJECT.md`, `docs/ai/STATUS.md`
**Why:** The new local database was empty, so no screen could be tested.
**Notes / gotchas:** A running dev server keeps serving cached (`unstable_cache`, 5 min) results after a reseed. Clear `.next/dev/cache/fetch-cache` or wait. All fake phone numbers are `0171100000x` / `0181100001x`.

## 2026-09-28 — Local dev database, production removed from `.env`
**Type:** config
**Tool:** Claude Code
**What changed:**
- Created local Postgres database `cubity_dev` (Homebrew `postgresql@17`) and applied all 8 migrations with `migrate deploy`
- `.env`: replaced the Neon `DATABASE_URL` / `DATABASE_URL_UNPOOLED` / `DIRECT_URL` with local `cubity_dev` URLs; `.env.example` rewritten for local setup
- `src/lib/db.ts`: throws in development if `DATABASE_URL` contains `neon.tech`
- `scripts/prisma-env.mjs`: refuses `migrate` / `push` / `studio` against a `neon.tech` URL unless `VERCEL` is set (Vercel builds still migrate production)
- `package.json`: new `db:migrate` script
- `.claude/launch.json`: `autoPort: true` (port 3000 is often taken by another project)
- Docs: `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/APP.md`, `docs/ai/PROJECT.md`, `docs/ai/STATUS.md`
**Why:** Local dev was reading and writing the live office database.
**Notes / gotchas:** Production credentials now exist only in Vercel env settings and the GitHub backup secret. The local DB starts empty. No production data was touched.

## 2026-09-28 — Project documentation initialized
**Type:** docs
**Tool:** Claude Code
**What changed:**
- Created `docs/ai/` with `PROJECT.md`, `ARCHITECTURE.md`, `STATUS.md`, `CHANGELOG.md`, `DECISIONS.md`
- Rewrote `AGENTS.md` into a cross-tool entry point: kept the auto-generated Next.js block and the database-confirmation rule, and added the project map, conventions, Hard rules (git + production DB), and Documentation rules
- `CLAUDE.md`: added a guardrail pointing at the `docs/ai/` logs next to `docs/APP.md`
**Why:** So any session or AI tool (Claude Code, Cursor, Codex, …) can pick up the project without re-explaining.
**Notes / gotchas:** No code or database changes. State at this point: `main` at `11fc881`, clean tree. History reconstructed from git:
- 2026-09-16: first version of Receivables (SQLite) → Neon Postgres on Vercel; letterhead due-statement PDFs; Android WebView APK; workspace hub with receivables moved under `/receivables`; bKash/bank payment card; promised amounts
- 2026-09-18/19: accountant/engineer role gate; Cursor rules and the add-product skill
- 2026-09-25: Invoice maker (typed IDs, paid seals, PDF); iOS wrapper; cached reads + pool of 5; WhatsApp simplification
- 2026-09-26: dated invoice receipts; nightly DB backup Action
- 2026-09-27: discounts on invoices and clients; derived paid total; invoice↔ledger bridge; create client from invoice; DB service catalog; voided ledger entries; motion system; optional promised date and optional third invoice-ID part; per-route loading states
