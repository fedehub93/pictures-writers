# 02: Highlight inline nel rich text con controllo in toolbar e geometria dal tema

**What to build:** Un autore può selezionare una porzione di testo in Heading o Text e applicarle un colore di sfondo dal Block toolbar, con lo stesso pannello colori del colore testo. Il documento salva solo il mark semantico e il colore; il look pillola viene risolto dal tema tramite CSS variables con fallback, e la pagina pubblica renderizza lo stesso mark del canvas.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Il rich text condiviso da Heading e Text registra un mark di highlight renderizzato come `<mark>`, presente nella stessa lista di estensioni usata dall'editor e dal render pubblico.
- [ ] Il mark salva il colore di sfondo come inline style: riferimento al token del tema per i colori del tema, valore letterale per palette e custom.
- [ ] Il mark supporta un attributo semantico opzionale di variante, senza alcun selettore di variante esposto in UI adesso.
- [ ] Il documento non salva padding né border-radius del mark; la geometria è definita da CSS variables del tema (`--highlight-padding`, `--highlight-radius`) con fallback ai valori pillola.
- [ ] La regola del mark nel foglio condiviso include padding orizzontale, radius, `box-decoration-break: clone`, colore testo ereditato e un fallback `@media (forced-colors: active)` con colori di sistema.
- [ ] La toolbar inline mostra due controlli separati: colore testo con icona palette e sfondo con icona evidenziatore; entrambi riusano un unico pannello colori parametrizzato per proprietà.
- [ ] Il pannello colori mantiene tema, palette, custom e reset; il reset dello sfondo rimuove solo il mark di highlight senza toccare colore testo, link, grassetto, corsivo o sottolineato.
- [ ] I pannelli continuano a portarsi nel documento che possiede l'editor, così restano dentro l'iframe del canvas.
- [ ] Test con editor Tiptap reale coprono applicazione, modifica e rimozione del highlight, condivisione del pannello, portal e round-trip dell'HTML salvato.
- [ ] Il render pubblico dello stesso HTML produce lo stesso mark e lo stesso schema dell'editor.
- [ ] I test di stylesheet coprono variabili con fallback, decorazione multi-riga e fallback forced-colors.
- [ ] Nessuna modifica al formato dei contenuti esistenti: testo, colori, link e altri mark restano invariati.

## Comments
