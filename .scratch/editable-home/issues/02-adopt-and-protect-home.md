# 02: Adottare e proteggere la Home

**What to build:** La prima Installation può creare e pubblicare una Page, poi assegnarla come Home una sola volta dal backoffice. La Home è riconoscibile nella lista Pages, ha lo slug interno in sola lettura e non può essere eliminata né messa offline. Pubblicazione e assegnazione aggiornano subito `/`.

**Blocked by:** 01 - Home come Page servita su `/`

**Status:** done

- [x] La lista Pages mostra un badge Home sulla Page referenziata dalle Installation settings.
- [x] L'azione “Imposta come Home” è visibile solo quando non esiste una Home e la Page è già pubblicata.
- [x] L'azione richiede l'autorizzazione di pubblicazione delle Page e non introduce una nuova area di permessi.
- [x] L'assegnazione imposta il riferimento e lo slug interno `home` nella stessa transazione.
- [x] L'assegnazione è rifiutata con un messaggio chiaro se la Page non è pubblicata, se esiste già una Home o se un'altra Page possiede lo slug `home`.
- [x] I dettagli della Page Home mostrano lo slug in sola lettura e rendono chiaro che la Page è servita su `/`, mentre il titolo resta modificabile.
- [x] Eliminazione e unpublish della Home sono assenti o disabilitati nell'interfaccia e rifiutati anche dalle procedure server.
- [x] La Home resta modificabile in bozza: il salvataggio della versione live crea una nuova revisione e la Home pubblica resta invariata finché la nuova revisione non viene pubblicata.
- [x] La pubblicazione della Home e l'assegnazione della Home revalidano `/` con lo scope layout.
- [x] I test server coprono assegnazione, conflitto di slug, protezioni di eliminazione e unpublish, badge e revalidation.

## Comments

2026-12-12 — Landed in `42cf153d`.

- Added `assignHomePage`, which locks the target root and, in one transaction, refuses an unpublished Page, an existing Home or a taken `home` slug, then claims the Home slot with a conditional settings update and writes the slug. The conditional update keeps two concurrent assignments from silently replacing each other.
- Added the `pages.assignHome` procedure, gated by `PERMISSIONS.PAGES_PUBLISH` rather than a new permission area. It revalidates `/` with the layout scope and also retires the Page's previous public slug, so adopting a Page never leaves a stale copy at its old URL.
- Home lifecycle guards: `deletePageRoot` and `unpublishPageVersion` refuse the Home, and `savePageVersion` refuses a slug change while the title stays editable. `isHomePageRoot` is the single reference probe shared by the guards and revalidation.
- Publishing the Home refreshes `/` with the layout scope; publishing any other Page keeps revalidating its own slug.
- Admin surfaces: the Pages list shows a Home badge derived from the Installation reference and offers “Set as Home” only to an eligible row while no Home exists; delete and unpublish are absent for the Home in both the list and the builder header; the details form shows the Home slug read-only with the `/` note.
- Server tests cover the publish-authority gate, assignment, all three refusals, slug lock, delete/unpublish protections, list/builder markers, old-slug retirement, draft isolation and layout-scoped revalidation.

Verification: `npm run lint` 0 errors (244 pre-existing warnings), `npm run typecheck` clean, `npm run test:run` 329 files / 2961 tests passed, `npm run check:doc-citations` 0 broken citations, `npm run build:agent` succeeded. No browser probe was run for this ticket.
