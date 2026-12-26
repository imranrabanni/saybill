<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All business data goes through `src/lib/storage.ts`: the signed-in account's cache, loaded per page and written by `src/lib/account-data.ts`, so rules stay synchronous and in one place (await `committed()` after a write).
- App pages live under `src/routes/_authenticated/`, and every server function except reading a shared copy requires `requireSupabaseAuth` (a page guard does not protect them); row level security keeps accounts apart, so every account table is owner-only.
- Shared copies are reached only through `src/lib/share.server.ts` (table has RLS and no policies), except the database trigger that switches a quote's copy off when it is cancelled or deleted: a visitor must get nothing but the document whose link they hold.
- Draft/issued, quote, share-link and no-VAT-without-TRN rules are enforced by database triggers as well as `storage.ts`, and credit notes and payments are written only by `src/lib/credit.server.ts` and `payment.server.ts` (accounts can't insert them): a screen or a hand-made request must not be able to break them.
- AI only extracts facts (null when unstated), turns a question into a fixed query that code answers, or words a message from facts code gives it, and code rejects wording that adds any; money and dates are computed in `src/lib/money.ts` and `dates.ts` in integer fils: totals must be exact and nothing guessed.
- `src/lib/pdf.ts` is the only document layout; on-screen pages and printing render that PDF, so the three cannot drift apart.
- Saved documents keep a snapshot of business details: later settings changes must not rewrite issued documents.
- Voice and photo input only add text to the job box, so one extraction path builds every preview; audio and photos stay in memory, never stored or logged, as the owner asked.
- Sums, titles and layouts read a document's lines through `linesOf`/`totalsOf` in `src/lib/document.ts`: older records have no per-line VAT choice and must keep their figures.

- The public `/` route selects the reference landing or existing Home from the account context; Home remains behind `AccountGate`, and all other business pages stay under `_authenticated`, preserving URLs and account isolation. App screens use one dark theme in `:root` of `src/styles.css` copied from the landing palette (no appearance setting; print resets to white paper), so SayBill looks like one product; landing effects stay scoped to `.landing`.
- Computer layouts use only the screen-only `desk`/`wide` variants (`useIsDesktop` where the markup differs), so phones, print and PDFs keep the base styles; home screen install is a manifest and icons with no service worker, as the owner wants no offline support.
