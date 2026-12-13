# 06: Blocco Reviews

**What to build:** Un blocco collezione che mostra le recensioni pubblicate, con card configurabili e dialog “Leggi tutto”, riutilizzando il contratto di anteprima e i primitivi di presentazione introdotti per LatestPosts.

**Blocked by:** 05 - Blocco LatestPosts

**Status:** done

- [x] `Reviews` è un blocco collezione separato, non un blocco-sezione completo, e non include titolo o introduzione.
- [x] Il blocco entra nella categoria `Dynamic` ed è disponibile su tutte le Page.
- [x] Mostra solo recensioni pubblicate, ordinate dalla più recente, con un limite configurabile.
- [x] Permette di scegliere le colonne e di mostrare o nascondere stelle, data e acquisto verificato.
- [x] Supporta card troncate con dialog “Leggi tutto”, riusando i primitivi esistenti delle recensioni.
- [x] Non introduce filtri per prodotto.
- [x] Un insieme vuoto non produce card rotte: il blocco non renderizza contenuto pubblico.
- [x] Il builder mostra un'anteprima con dati reali letti dal server, riusando il contratto di anteprima dei blocchi collezione.
- [x] La pagina pubblicata esegue la query sul server e non aggiunge una nuova API pubblica.
- [x] Modifiche alle recensioni invalidano tutte le Page pubbliche che possono contenere `Reviews`, non solo `/`.
- [x] I test coprono limite, colonne, toggle, esclusione delle recensioni non pubblicate, empty state, dialog, anteprima, parità canvas/pagina e revalidation.

## Comments

### 2026-12-13 - landed in 500fc7fe, refined in 12756bc6

`Reviews` is a page-only collection block in the `Dynamic` category, next to
`LatestPosts`. It has no title or introduction: the author composes those with
Container, Heading and Text around the grid.

The block renders published reviews only, newest first by `date` with an `id`
tie-breaker, and supports a limit (1–12), a 1–4 column grid, and independent
stars, date and verified-purchase toggles. Every card is truncated to three
lines and opens the full review in a dialog. The card and the dialog are the
shared `Review` and the new `ReviewDialog`, which the legacy home testimonials
and the product-carousel section now use too, so the three surfaces cannot
drift. The empty collection renders no public markup and a selectable marker in
the canvas.

The builder receives a server snapshot of the same public query through Puck
metadata (`collections.reviews`); the published render calls the query inside
the server component. No public API was added.

Review changes now refresh every public Page route: the `review` revalidation
scope already refreshed `/` and `/shop`, and it now also revalidates the
catch-all page pattern `/(home)/(routes)/[...slug]`. Publishing and unpublishing
already did this; editing or deleting a **published** review now does too, while
a draft edit refreshes nothing.

The review pass extracted the shared dialog (the Standards review found the
block duplicating the legacy section), moved the collection ceiling to one
constant, added the ordering tie-breaker (the Spec review found the canvas
subset and the page could disagree on same-date rows) and wired the missing
edit/delete revalidation.

Verification:

- `npm run lint` — 0 errors, 244 pre-existing warnings.
- `npm run typecheck` — pass.
- `npm run test:run` — 338 files, 3059 tests passed.
- `npm run build:agent` — production build against the agent database passed.
- No browser probe was run for this ticket: the agent seed carries no reviews,
  and the canvas snapshot, toggles, columns, empty state, dialog and parity are
  covered by `reviews-block.test.tsx`, the data rules by
  `published-reviews.test.ts` and the invalidation by the router and
  `revalidate-content` tests.

