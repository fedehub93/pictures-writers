# 01: Decoration su Heading e Text

**What to build:** Heading e Text espongono il campo Decoration standard e dipingono la decorazione sul Block root esattamente come gli altri blocchi, così un autore può dare un background, un bordo, un radius o un'opacità all'intero blocco senza cambiare i documenti esistenti.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] `Heading` e `Text` dichiarano il campo Decoration completo, nella stessa posizione degli altri blocchi (dopo Typography).
- [x] Il render condiviso di entrambi i blocchi emette le Style variables di decoration insieme a quelle di layout, size, spacing e typography.
- [x] Il Block root di entrambi i blocchi porta la classe di decoration condivisa e riceve le variabili anche quando è un heading o un div.
- [x] La decorazione è responsive per Breakpoint con la stessa cascata degli altri blocchi e supporta reset per proprietà.
- [x] I documenti esistenti senza decoration non cambiano markup né stile; non viene introdotto nessun default di decoration e nessuna migrazione.
- [x] Canvas e pagina pubblica producono lo stesso markup per gli stessi props, coperto dai test di parità esistenti.
- [x] I test del blocco coprono campo presente, classi root, variabili emesse e reset; i test di stylesheet coprono l'applicazione sul root.

## Comments

### 2026-12-15 - landed in 1af6b743

`Heading` and `Text` expose the standard `DecorationField` after Typography and
render decoration variables through `getDecorationVars` alongside layout, size,
spacing and typography.

Both block roots carry `puck-deco` when authored decoration variables exist, and
the shared root `getDecorationVars` output handles responsive Breakpoints and
per-property resets. No decoration defaults or migrations were added, so
existing documents without decoration keep the same markup and styles.

Verification:

- `npm run lint` — 0 errors, 244 pre-existing warnings.
- `npm run typecheck` — pass.
- `npm run test:run` — 338 files, 3065 tests passed.
- After tightening the reset assertions, the four touched Puck test files were
  rerun: 128 tests passed.
- `npm run build:agent` was not run: the ticket does not touch routing, config
  or Prisma. No browser probe was run; markup, root classes, emitted variables,
  computed decoration styles and canvas/page parity are covered by the block
  tests and `render-pipeline.test.tsx`.
