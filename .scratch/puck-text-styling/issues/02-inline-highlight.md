# 02: Highlight inline nel rich text con controllo in toolbar e geometria dal tema

**What to build:** Un autore può selezionare una porzione di testo in Heading o Text e applicarle un colore di sfondo dal Block toolbar, con lo stesso pannello colori del colore testo. Il documento salva solo il mark semantico e il colore; il look pillola viene risolto dal tema tramite CSS variables con fallback, e la pagina pubblica renderizza lo stesso mark del canvas.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Il rich text condiviso da Heading e Text registra un mark di highlight renderizzato come `<mark>`, presente nella stessa lista di estensioni usata dall'editor e dal render pubblico.
- [x] Il mark salva il colore di sfondo come inline style: riferimento al token del tema per i colori del tema, valore letterale per palette e custom.
- [x] Il mark supporta un attributo semantico opzionale di variante, senza alcun selettore di variante esposto in UI adesso.
- [x] Il documento non salva padding né border-radius del mark; la geometria è definita da CSS variables del tema (`--highlight-padding`, `--highlight-radius`) con fallback ai valori pillola.
- [x] La regola del mark nel foglio condiviso include padding orizzontale, radius, `box-decoration-break: clone`, colore testo ereditato e un fallback `@media (forced-colors: active)` con colori di sistema.
- [x] La toolbar inline mostra due controlli separati: colore testo con icona palette e sfondo con icona evidenziatore; entrambi riusano un unico pannello colori parametrizzato per proprietà.
- [x] Il pannello colori mantiene tema, palette, custom e reset; il reset dello sfondo rimuove solo il mark di highlight senza toccare colore testo, link, grassetto, corsivo o sottolineato.
- [x] I pannelli continuano a portarsi nel documento che possiede l'editor, così restano dentro l'iframe del canvas.
- [x] Test con editor Tiptap reale coprono applicazione, modifica e rimozione del highlight, condivisione del pannello, portal e round-trip dell'HTML salvato.
- [x] Il render pubblico dello stesso HTML produce lo stesso mark e lo stesso schema dell'editor.
- [x] I test di stylesheet coprono variabili con fallback, decorazione multi-riga e fallback forced-colors.
- [x] Nessuna modifica al formato dei contenuti esistenti: testo, colori, link e altri mark restano invariati.

## Comments

### 2026-12-15 - landed in 621580e0

`RichTextHighlightMark` is registered in the shared `richTextExtensions` list, so
Heading/Text editor and public render resolve the same `<mark>` schema. The mark
stores only `color` (theme token or literal) and an optional
`data-highlight-variant`, renders the background as inline style, and keeps
geometry out of stored content. `puck-base.css` now resolves horizontal padding
and pill radius from `--highlight-padding` / `--highlight-radius`, clones box
decoration across line breaks, inherits text colour and falls back to system
`Mark` / `MarkText` in forced-colours mode.

`ColorPickerPopover` is parameterised by `property`; the inline toolbar renders
separate text-colour (palette icon) and highlight-colour (highlighter icon)
controls sharing the theme/palette/custom/reset panel, both portaled into the
editor's document. Resetting the highlight removes only that mark. The guide
`docs/puck-canvas.md` was updated for the second colour control and checklist.

Verification:

- `npm run lint` - 0 errors, 244 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run check:doc-citations` - pass (106 docs, 0 broken citations).
- `npm run test:run` - 339 files, 3078 tests passed.
- After the review follow-ups (pill fallback, active-value/change coverage,
  public `Render` coverage), the focused files were rerun: 3 files, 47 tests
  passed.
- `npm run build:agent` was not run: the ticket does not touch routing, config
  or Prisma. No browser probe was run; mark output, Tiptap commands, toolbar
  panels, portal placement, public render and stylesheet rules are covered by
  the rich-text, block and stylesheet tests.
