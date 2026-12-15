# 04: Documentare highlight inline e line-height accoppiato (ADR + glossario)

**What to build:** La decisione sul highlight inline semantico con geometria risolta dal tema e quella sul line-height accoppiato derivato al render sono registrate in un ADR e nei termini del glossario, con l'indice ADR aggiornato e i riferimenti di documentazione coerenti.

**Blocked by:** 02 - Highlight inline nel rich text con controllo in toolbar e geometria dal tema; 03 - Controllo Line height con default accoppiato ai preset, preset Tailwind e 6XL

**Status:** ready-for-agent

- [ ] Un nuovo ADR registra il modello del highlight inline: contenuto semantico nel documento (mark + colore + variante opzionale), geometria decisa dal tema via CSS variables con fallback, e le alternative scartate (solo colore, geometria salvata per selezione, impostazioni globali, classi/stili riutilizzabili).
- [ ] Lo stesso ADR registra il line-height accoppiato al preset font-size: default derivato al render, solo l'override è salvato, cascata tra Breakpoint stile Tailwind, preset di override come scorciatoia.
- [ ] L'indice ADR è aggiornato con la nuova voce e i collegamenti corretti.
- [ ] Il glossario accoglie i nuovi termini (highlight inline e default line-height accoppiato) senza dettagli implementativi.
- [ ] La documentazione eventualmente citata negli ADR esiste in HEAD e `check:doc-citations` passa.

## Comments
