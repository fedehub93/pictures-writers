# 04: Documentare highlight inline e line-height accoppiato (ADR + glossario)

**What to build:** La decisione sul highlight inline semantico con geometria risolta dal tema e quella sul line-height accoppiato derivato al render sono registrate in un ADR e nei termini del glossario, con l'indice ADR aggiornato e i riferimenti di documentazione coerenti.

**Blocked by:** 02 - Highlight inline nel rich text con controllo in toolbar e geometria dal tema; 03 - Controllo Line height con default accoppiato ai preset, preset Tailwind e 6XL

**Status:** done

- [x] Un nuovo ADR registra il modello del highlight inline: contenuto semantico nel documento (mark + colore + variante opzionale), geometria decisa dal tema via CSS variables con fallback, e le alternative scartate (solo colore, geometria salvata per selezione, impostazioni globali, classi/stili riutilizzabili).
- [x] Lo stesso ADR registra il line-height accoppiato al preset font-size: default derivato al render, solo l'override è salvato, cascata tra Breakpoint stile Tailwind, preset di override come scorciatoia.
- [x] L'indice ADR è aggiornato con la nuova voce e i collegamenti corretti.
- [x] Il glossario accoglie i nuovi termini (highlight inline e default line-height accoppiato) senza dettagli implementativi.
- [x] La documentazione eventualmente citata negli ADR esiste in HEAD e `check:doc-citations` passa.

## Comments

### 2026-12-15 - landed in 751bef60

Added `docs/adr/0053-inline-highlight-and-paired-line-height.md`, recording
the semantic inline highlight model (stored mark, colour and optional variant;
theme-resolved geometry through `--highlight-padding` / `--highlight-radius`
with pill fallbacks) and the paired line-height model (exact preset matching,
render-derived defaults, stored overrides only, Breakpoint cascade and override
presets). The ADR lists the rejected alternatives for both decisions and is
linked from the ADR index's Site layout and Puck table.

`GLOSSARY.md` gains "Inline highlight" and "Paired line-height default" under
Block styling without implementation details. `docs/puck-canvas.md` now lists
`Decoration` in the sidebar checklist and covers the Line height control.

Verification:

- `npm run check:doc-citations` - pass (107 docs, 0 broken citations).
- `npm run lint`, `npm run typecheck` and the test suite were not run: the
  ticket changes documentation only.
