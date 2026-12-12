# 03: Contratto pubblico della Home

**What to build:** La Home è un contenuto editoriale completo anche per la scoperta pubblica: metadata e canonical vengono dalla Page Home, la sitemap la elenca solo come `/`, e i link interni che la puntano non usano lo slug interno.

**Blocked by:** 01 - Home come Page servita su `/`

**Status:** done

- [x] `generateMetadata` di `/` usa title, description e gli altri campi SEO della versione live della Home, con i metadata dell'Installation come fallback quando un campo è assente.
- [x] Il canonical di `/` è sempre `${siteUrl}/`, indipendentemente dallo slug interno della Home.
- [x] La sitemap contiene la Home una sola volta come `/`.
- [x] La Page Home è esclusa dalle entry generate dalle Page pubblicate, quindi il suo slug interno non compare nella sitemap.
- [x] Uno SmartLink che punta alla Page Home viene risolto a `/`, sia nelle Page sia nelle Site region.
- [x] Un link esterno o un URL scritto a mano verso lo slug interno non viene trasformato in un secondo URL pubblico.
- [x] I test coprono metadata e fallback, canonical, sitemap e risoluzione SmartLink.

## Comments

2026-12-12 - Landed in `e5aa4e0c`.

- Added `getHomeMetadata`, now exported by `/` through `generateMetadata`: the live Home's title, description, robots and social fields override the Installation head metadata field by field, blank strings count as absent, and the canonical plus Open Graph URL always stay `${siteUrl}/`. A missing Home or a missing live version returns the Installation metadata unchanged.
- The sitemap and the route prebuild now share `publishedPageRootsWhere(homePageId)`, so the root referenced as the Home is excluded from published-Page entries and `/` remains the only front-page URL. The sitemap test assigns a root whose slug is not `home` to prove the exclusion follows the reference.
- `resolveSmartLink` reads the `homeInstallation` relation of a Page target and resolves it to `/`; the same function serves Page documents and Site regions. External links, including a hand-written `/home/`, are left as authored.
- Tests: metadata and per-field fallback, canonical and stale social URL, sitemap uniqueness and reference-based exclusion, SmartLink to the Home directly and through a published Page and a live Site region, external `/home/` untouched.

Verification: `npm run lint` 0 errors (244 pre-existing warnings), `npm run typecheck` clean, `npm run test:run` 330 files / 2975 tests passed, `npm run check:doc-citations` 0 broken citations, `npm run build:agent` succeeded. No browser probe was run: this ticket changes server output only.
