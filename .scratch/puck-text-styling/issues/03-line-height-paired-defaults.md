# 03: Controllo Line height con default accoppiato ai preset, preset Tailwind e 6XL

**What to build:** Typography espone il controllo Line height. Scegliendo un preset di font-size, il line-height arriva automaticamente dal rapporto accoppiato; l'autore può sovrascriverlo con valore libero o preset Tailwind e tornare al default con un reset. La scala font-size aggiunge 6XL. Tutto funziona tra Breakpoint con la stessa cascata delle altre proprietà tipografiche.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] La scala dei preset font-size aggiunge 6XL = 3.75rem (60px).
- [ ] Ogni preset font-size porta un rapporto line-height unitless stile Tailwind v4: XS 1.333, SM 1.429, BASE 1.5, LG 1.556, XL 1.4, 2XL 1.333, 3XL 1.2, 4XL 1.111, 5XL 1, 6XL 1.
- [ ] Il renderer tipografico deriva il default accoppiato solo con match esatto valore+unità del preset (per esempio `1.5rem` sì, `24px` no); valori custom o assenti restano senza default accoppiato.
- [ ] Nel documento si salva solo l'eventuale override esplicito; il default accoppiato è calcolato al render.
- [ ] Cambiare il preset font-size aggiorna il line-height dove non c'è override; un override esplicito persiste al cambio del font-size.
- [ ] Tra Breakpoint l'ordine di risoluzione è: override del Breakpoint corrente, altrimenti default accoppiato del Breakpoint corrente, altrimenti override ereditato da Breakpoint più largo, altrimenti default accoppiato ereditato da Breakpoint più largo, altrimenti non impostato (`normal`).
- [ ] Le variabili line-height emesse restano quelle del pipeline Style variable esistente e la cascata nel foglio condiviso esprime l'ordine concordato; canvas e pagina pubblica sono in parità.
- [ ] Il controllo Line height compare nel pannello Typography accanto al font-size e accetta numero unitless di default, unità di lunghezza/percentuale e keyword `normal`.
- [ ] Il controllo mostra come placeholder il default accoppiato quando non c'è override (es. `default (1.2)`) e il reset rimuove l'override riportando al default accoppiato.
- [ ] Il controllo offre i preset di override NONE 1, TIGHT 1.25, SNUG 1.375, NORMAL 1.5, RELAXED 1.625, LOOSE 2; selezionarli scrive un override esplicito.
- [ ] I test del render coprono derivazione, override, persistenza dell'override, cascata tra Breakpoint, custom size non accoppiato e 6XL.
- [ ] I test della vista Typography coprono placeholder, valore effettivo, input libero, unità/keyword, preset di override e reset.
- [ ] I test di stylesheet coprono la catena di fallback del line-height nella ladder responsive.
- [ ] Nessuna modifica a schema DB o migrazione; i documenti esistenti senza line-height e senza font-size preset renderizzano come prima.

## Comments
