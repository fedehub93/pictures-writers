# 01: Decoration su Heading e Text

**What to build:** Heading e Text espongono il campo Decoration standard e dipingono la decorazione sul Block root esattamente come gli altri blocchi, così un autore può dare un background, un bordo, un radius o un'opacità all'intero blocco senza cambiare i documenti esistenti.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `Heading` e `Text` dichiarano il campo Decoration completo, nella stessa posizione degli altri blocchi (dopo Typography).
- [ ] Il render condiviso di entrambi i blocchi emette le Style variables di decoration insieme a quelle di layout, size, spacing e typography.
- [ ] Il Block root di entrambi i blocchi porta la classe di decoration condivisa e riceve le variabili anche quando è un heading o un div.
- [ ] La decorazione è responsive per Breakpoint con la stessa cascata degli altri blocchi e supporta reset per proprietà.
- [ ] I documenti esistenti senza decoration non cambiano markup né stile; non viene introdotto nessun default di decoration e nessuna migrazione.
- [ ] Canvas e pagina pubblica producono lo stesso markup per gli stessi props, coperto dai test di parità esistenti.
- [ ] I test del blocco coprono campo presente, classi root, variabili emesse e reset; i test di stylesheet coprono l'applicazione sul root.

## Comments
