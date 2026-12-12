# 04: CSS ID nel field Layout

**What to build:** Ogni blocco che espone il field Layout ha un CSS ID in fondo al pannello, separato dai controlli visivi, che rende il blocco una destinazione interna `#...` sia nel canvas sia nella pagina pubblicata.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Il field Layout contiene un controllo CSS ID in fondo al pannello, dopo un Separator condiviso.
- [x] Il CSS ID è un valore unico per il blocco, non un valore per breakpoint, e non cambia cambiando viewport.
- [x] Il controllo è disponibile su tutti i blocchi che espongono Layout, inclusi quelli con solo Display, ed è assente dal Root del documento.
- [x] Il valore viene normalizzato: `#` iniziale rimosso, minuscole, lettere/numeri/trattini, inizio con una lettera, lunghezza massima, vuoto significa assente.
- [x] Un CSS ID assente non emette alcun attributo; un CSS ID valido è applicato al root reale del blocco in canvas e pagina pubblicata.
- [x] Il controllo ha reset coerente con gli altri field e un helper breve con il frammento risultante.
- [x] I documenti esistenti senza CSS ID continuano a renderizzare senza modifiche.
- [x] Un CSS ID duplicato nella stessa versione di una Page o di una Site region viene rifiutato al salvataggio con un messaggio chiaro.
- [x] I test coprono normalizzazione, reset, posizione sotto il Separator, applicazione al root, assenza del controllo sul Root, parità canvas/pagina e duplicati rifiutati.

## Comments

### 2026-12-12 — landed in 01c0f507, refined in 0f577dc4

The Layout value is now `LayoutValue`: the responsive entries plus one optional
`cssId` stored beside them. `LayoutField` and `DisplayOnlyLayoutField` render a
CSS ID group after a shared `Separator`; `RootLayoutField` omits it. The group
normalizes as the author types (`#`, case, invalid characters, 64-character
cap, a fragment that does not start with a letter is rejected rather than
retargeted), offers the usual reset, and shows the resulting `#fragment`.

`getLayoutCssId` re-normalizes at render time and every Layout-exposing block
puts the value on its real root (including the Container's slot surface, the
Button's anchor/span, and the Image's anchor). A Layout value that carries only
the CSS ID authors no layout, so the Container and the Top bar fall back to
their default layout instead of collapsing.

`findDuplicateCssId` reads only a block's Layout value (nested slots and zones
included) and both `savePageVersion` and `saveSiteRegionVersion` refuse a
duplicate with a CONFLICT message naming the fragment.

Verification:

- `npm run typecheck` — pass.
- `npm run lint` — pass, 0 errors (the repository's existing warnings remain).
- `npm test` — 333 files, 3020 tests passed.
- `npm run build:agent` — production build against the agent database passed.
- `npm run check:doc-citations` — 106 docs, 0 broken citations.
- Builder probe against `pictures_writers_agent`: the CSS ID control appears
  under the Layout `Separator`; typing `#Testimonials` produced `testimonials`
  with helper `#testimonials`, and the canvas block root carried
  `id="testimonials"`. No page errors.
- Panel position, reset and normalization are covered by
  `layout-css-id-field.test.tsx`; canvas/page root parity by
  `render-pipeline.test.tsx` (plus `css-id-icon.test.tsx` for the lazy Icon).
