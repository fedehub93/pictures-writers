# 03: Controllo Line height con default accoppiato ai preset, preset Tailwind e 6XL

**What to build:** Typography espone il controllo Line height. Scegliendo un preset di font-size, il line-height arriva automaticamente dal rapporto accoppiato; l'autore può sovrascriverlo con valore libero o preset Tailwind e tornare al default con un reset. La scala font-size aggiunge 6XL. Tutto funziona tra Breakpoint con la stessa cascata delle altre proprietà tipografiche.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] La scala dei preset font-size aggiunge 6XL = 3.75rem (60px).
- [x] Ogni preset font-size porta un rapporto line-height unitless stile Tailwind v4: XS 1.333, SM 1.429, BASE 1.5, LG 1.556, XL 1.4, 2XL 1.333, 3XL 1.2, 4XL 1.111, 5XL 1, 6XL 1.
- [x] Il renderer tipografico deriva il default accoppiato solo con match esatto valore+unità del preset (per esempio `1.5rem` sì, `24px` no); valori custom o assenti restano senza default accoppiato.
- [x] Nel documento si salva solo l'eventuale override esplicito; il default accoppiato è calcolato al render.
- [x] Cambiare il preset font-size aggiorna il line-height dove non c'è override; un override esplicito persiste al cambio del font-size.
- [x] Tra Breakpoint l'ordine di risoluzione è: override del Breakpoint corrente, altrimenti default accoppiato del Breakpoint corrente, altrimenti override ereditato da Breakpoint più largo, altrimenti default accoppiato ereditato da Breakpoint più largo, altrimenti non impostato (`normal`).
- [x] Le variabili line-height emesse restano quelle del pipeline Style variable esistente e la cascata nel foglio condiviso esprime l'ordine concordato; canvas e pagina pubblica sono in parità.
- [x] Il controllo Line height compare nel pannello Typography accanto al font-size e accetta numero unitless di default, unità di lunghezza/percentuale e keyword `normal`.
- [x] Il controllo mostra come placeholder il default accoppiato quando non c'è override (es. `default (1.2)`) e il reset rimuove l'override riportando al default accoppiato.
- [x] Il controllo offre i preset di override NONE 1, TIGHT 1.25, SNUG 1.375, NORMAL 1.5, RELAXED 1.625, LOOSE 2; selezionarli scrive un override esplicito.
- [x] I test del render coprono derivazione, override, persistenza dell'override, cascata tra Breakpoint, custom size non accoppiato e 6XL.
- [x] I test della vista Typography coprono placeholder, valore effettivo, input libero, unità/keyword, preset di override e reset.
- [x] I test di stylesheet coprono la catena di fallback del line-height nella ladder responsive.
- [x] Nessuna modifica a schema DB o migrazione; i documenti esistenti senza line-height e senza font-size preset renderizzano come prima.

## Comments

### 2026-12-15 - landed in 67775d65

`src/puck/fields/typography/line-height.ts` holds the exact-value preset pairing
and the breakpoint resolver: a local override wins over the local paired
default, and a breakpoint with no local decision inherits the wider resolution
through the existing `--lh-d` / `--lh-t` / `--lh-m` variables. `getTypographyVars`
emits only those existing variables, so the shared stylesheet ladder and both
render paths stay unchanged and in parity. Font-size presets now include 6XL and
their Tailwind v4 unitless ratios.

`TypographyView` gains the Line height control next to Font size with the paired
default placeholder, free unitless/length/percentage/`normal` input and the
Tailwind-style override presets; reset clears the local override. The panel
receives the breakpoint-resolved line height so the placeholder reports the
effective default even when a local custom font size inherits a wider pairing.

Verification:

- `npm run lint` - 0 errors, 244 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run test:run` - 340 files, 3114 tests passed.
- `npm run build:agent` was not run: the ticket does not touch routing, config
  or Prisma. No browser probe was run; renderer, Typography view and stylesheet
  seams are covered by the Vitest suite.
