# 01: Home come Page servita su `/`

**What to build:** L'Installation ha un riferimento unico alla Page che è la sua Home; `/` renderizza la versione live di quella Page con Puck, oppure il fallback legacy quando la Home non esiste ancora. Bootstrap crea una Home neutral pubblicata per una nuova Installation. La decisione è registrata in un ADR.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Le Installation settings hanno un riferimento opzionale e unico a una Page, con cancellazione della Page impedita dal database.
- [x] `/` risolve il riferimento alla Page Home e renderizza la sua versione live con Puck.
- [x] Se la Home manca o non ha una versione live, `/` renderizza il fallback legacy e non restituisce 404.
- [x] La Home non è pubblicata anche al suo slug interno: la route normale delle Page non la serve come seconda URL.
- [x] Bootstrap crea una Home publicata con titolo “Home”, slug `home`, composizione neutral di Heading e Text, e la assegna nella stessa transazione che crea l'amministratore e registra l'identità dell'Installation.
- [x] La Home di Bootstrap non contiene brand, immagini del cliente, LatestPosts, Reviews o form.
- [x] Un secondo tentativo di Bootstrap non crea una seconda Home e non modifica l'assegnazione esistente.
- [x] Un'Installation esistente continua a mostrare la Home legacy finché non le viene assegnata una Home editoriale.
- [x] Un ADR registra la Home come Page referenziata dalle Installation settings, le alternative scartate e le conseguenze per la prima Installation.
- [x] I test server coprono Bootstrap, risoluzione della Home, fallback, unicità del riferimento e assenza della seconda URL.

## Comments

2026-12-11 — Landed in `58342edb`.

- Added the nullable, unique `Settings.homePageId` reference with `onDelete: Restrict`, its additive migration, and the `homeInstallation` back-relation (ADR-0052).
- `/` now resolves the Home reference to the live `PageVersion` through `getHomePage` and renders it with Puck. A null reference or a missing live version renders the extracted `LegacyHome`, never a 404.
- The Home root is excluded from `getPublishedPageBySlug` and `getPublishedPagesBuilding`, so its internal slug is neither served nor prebuilt.
- Bootstrap creates the neutral published Home (Heading + Text, no brand, images, collections or form) and assigns it inside the same transaction that assigns the administrator role and records the Installation identity. A second attempt is refused before it can create another Home or touch the assignment.
- Shared published-page hydration extracted so the slug lookup and the Home lookup cannot drift.
- Docs: ADR-0052 and its index row, plus the `Home` glossary entry.

Verification: `npm run lint` 0 errors (244 pre-existing warnings), `npm run typecheck` clean, `npm run test:run` 328 files / 2947 tests passed, `npm run check:doc-citations` 0 broken citations, `npm run build:agent` succeeded. No browser probe was run for this ticket.
