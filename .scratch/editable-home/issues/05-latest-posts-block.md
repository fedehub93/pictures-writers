# 05: Blocco LatestPosts

**What to build:** Un blocco collezione che mostra gli ultimi articoli pubblicati, disponibile su qualsiasi Page e configurabile senza costruire a mano le card. L'autore compone titolo, introduzione e sfondo con gli altri blocchi.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `LatestPosts` è un blocco collezione separato, non un blocco-sezione completo, e non include titolo o introduzione.
- [x] Il blocco entra in una nuova categoria `Dynamic` della palette ed è disponibile su tutte le Page.
- [x] Mostra solo Post live, ordinati dal più recente, con un limite configurabile.
- [x] Supporta un filtro opzionale per una singola categoria del blog.
- [x] Permette di mostrare o nascondere immagine, data, autori e categorie.
- [x] Usa Layout, Size, Spacing, Typography e Decoration standard per colonne e spaziatura.
- [x] Un insieme vuoto non produce card rotte né copy di scuse: il blocco non renderizza contenuto pubblico.
- [x] Il builder mostra un'anteprima con dati reali letti dal server all'apertura, senza fetch dal browser.
- [x] La pagina pubblicata esegue la query sul server e non aggiunge una nuova API pubblica.
- [x] Pubblicazione e unpublish di un Post invalidano tutte le Page pubbliche che possono contenere `LatestPosts`, non solo `/`.
- [x] I test coprono limite, filtro categoria, toggle, esclusione delle bozze, empty state, anteprima, parità canvas/pagina e revalidation.

## Comments

### 2026-12-12 - landed in a763a3ae, refined in 1511558b

`LatestPosts` is a page-only collection block registered under the new
`Dynamic` palette category. It has no title or introduction: the author composes
those with Container, Heading and Text around the grid.

The block reads live posts only, newest first by `firstPublishedAt`, and
supports a limit (1–12), one optional category slug, and independent image,
date, author and category toggles. Its root carries the standard Layout, Size,
Spacing, Typography and Decoration fields and a responsive base grid that an
authored Layout value overrides.

The builder receives a server snapshot of the same public query through Puck
metadata (`collections.latestPosts`), including the category options, so
opening the canvas adds no browser fetch. The published render calls the query
inside the server component and renders the shared pure view; an empty
collection returns no public markup. Canvas and page share one render function.

Post publish and unpublish now revalidate the public catch-all route pattern
`/(home)/(routes)/[...slug]` as well as `/`, so a `LatestPosts` block on a
non-home Page does not go stale. A review pass fixed the preview window (the
snapshot was being clamped to the block maximum) and moved ordering to the
query so the canvas and the page cannot disagree on tie-breakers.

Verification:

- `npm run typecheck` — pass.
- `npm run lint` — 0 errors; the repository's existing warnings remain.
- `npm test` — 336 files, 3040 tests passed.
- `npm run build:agent` — production build against the agent database passed.
- No browser probe was run for this ticket; the canvas snapshot, toggles,
  empty state and parity are covered by `latest-posts-block.test.tsx`, and the
  data rules by `latest-published-posts.test.ts`.
