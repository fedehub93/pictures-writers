# 0053 — Semantic inline highlight with theme-resolved geometry, and a paired line-height default derived at render

**Status**: accepted

**Date**: 2026-12-15

**Related**: [0040](./0040-one-element-tree-in-canvas-and-page.md) (canvas and
page render the same markup), [0041](./0041-inline-text-editing-in-puck-blocks.md)
(the block toolbar and shared rich-text schema; this record adds one control and
one mark without changing that model), [0044](./0044-size-and-spacing-style-fields.md)
(the Style variable pipeline and field order), [0039](./0039-one-breakpoint-ladder.md)
(the shared Breakpoint ladder), [0045](./0045-block-starting-look-is-a-class-of-style-variables.md)
(a block's look is declared as Style variables in a class, not copied per
instance).

## Context

Recreating the legacy Home in Puck exposed two gaps in the text styling layer.

The legacy hero highlights a phrase inside a paragraph with a rounded background
colour. Block-level decoration paints the whole Block root, so it cannot single
out a run of text, and the inline formatting toolbar had only text colour and
link controls. Storing padding and radius beside each selection would freeze one
Installation's look into the document, and a future Installation must be able to
present the same stored pages with its own highlight geometry.

Typography already carried a responsive line-height value in its stored shape,
style-variable renderer and stylesheet ladder, but exposed no control for it and
paired no default with the font-size presets. Without a pair, every author who
picked a preset had to type a line height by hand or leave the browser default.
The font-size ladder also stopped at 5XL while the legacy hero uses a
6xl-equivalent display size.

Both gaps have the same shape: what the author means belongs in the document,
while how it looks in a given Installation or at the current Breakpoint belongs
below the document. The two decisions are recorded together for that reason.

## Decision

### Inline highlight: semantic content, geometry resolved by the theme

Heading and Text share one semantic highlight mark, rendered as a `<mark>`
element. It is registered in the same rich-text extension list used by the
canvas and the public renderer (`src/puck/fields/rich-text/extensions.ts`), so
stored markup resolves identically in both paths.

- The document stores the highlight's **background colour** only: a reference to
  a theme token when the author picks a theme colour, and the literal colour for
  a palette or custom selection. It also reserves an optional semantic variant
  attribute (`data-highlight-variant`) with no variant picker in the interface
  today, so future theme-defined highlight styles can be introduced without
  touching existing documents.
- The document stores **no geometry** — no padding and no border radius. The
  shared stylesheet (`src/puck/styles/puck-base.css`) resolves those from theme
  CSS variables, `--highlight-padding` and `--highlight-radius`, with
  pill-shaped fallback defaults that match the legacy hero phrase (`p-1` padding
  and the `rounded-md` radius, `0.25rem` and `calc(0.5rem - 2px)`). A future
  theme emits the same variables to reshape every existing highlight without a
  content migration.
- The mark clones its box decoration across line breaks
  (`box-decoration-break: clone`), inherits the surrounding text colour so the
  authored colour and bold/italic marks stay in charge, and switches to system
  `Mark`/`MarkText` colours under `forced-colors: active`.
- The block toolbar carries a second colour control beside text colour —
  palette icon for text, highlighter icon for background. Both reuse one colour
  panel parameterised by the property it reads, writes and clears, keeping the
  theme, palette, custom and reset options and portalling into the editor's
  document so the panel opens correctly inside the canvas iframe. Removing a
  highlight removes only that mark; text colour, links and emphasis are
  untouched, and the two colours combine independently on the same text.
- The Decoration field on the Block root remains the separate mechanism for
  painting a whole block. The two never stand in for each other.

### Paired line-height default: only an explicit override is stored

Typography gains a Line height control next to the font-size control. Each
font-size preset carries a unitless line-height ratio, paired with the exact
stored preset value and unit. The ladder gains 6XL (`3.75rem`, 60px) with the
same kind of pair as the existing presets:

| Preset | XS | SM | BASE | LG | XL | 2XL | 3XL | 4XL | 5XL | 6XL |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Paired ratio | 1.333 | 1.429 | 1.5 | 1.556 | 1.4 | 1.333 | 1.2 | 1.111 | 1 | 1 |

- Pairing is an **exact match** of the stored font size's value and unit against
  a preset. An equivalent value in another unit (for example `24px` instead of
  `1.5rem`) is a custom size and gets no paired default, so the system never
  invents a pairing for an arbitrary value.
- The paired default is **derived at render** from the stored font size, not
  stored. Only an explicit line-height override lives in the document. Changing
  the font-size preset therefore changes the line height wherever no override
  exists, and resetting the control removes the override and returns to the new
  paired default. An explicit override survives a later font-size change.
- The control shows the paired default as its placeholder when no override is
  set (for example `default (1.2)`). It accepts a unitless number, a length, a
  percentage or the `normal` keyword, and offers Tailwind-style override presets
  (NONE 1, TIGHT 1.25, SNUG 1.375, NORMAL 1.5, RELAXED 1.625, LOOSE 2) as
  shortcuts that write an explicit override rather than replacing the pairing.
- Across Breakpoints each rung resolves its own local decision first — an
  explicit override wins over that rung's paired default — and a rung with no
  local decision inherits the resolution of the wider Breakpoint. The order is:
  current override, current paired default, wider override, wider paired
  default, then unset (`normal`). The result travels through the existing
  responsive `--lh-*` Style variables and the existing typography stylesheet
  ladder (`src/puck/fields/typography/line-height.ts`,
  `src/puck/utils/get-style-vars.ts`); no new styling mechanism is introduced.
- The derivation lives in the shared typography Style-variable renderer, so
  every block exposing Typography gets the same behaviour and the canvas and the
  public page emit identical variables for the same props. A custom or unset
  font size with no override leaves line height unset and inherits the normal
  line height as before.

## Considered options

### Inline highlight

- **Colour only, without a semantic mark.** A generic styled span or an inline
  background colour with no meaning attached. Rejected: the document would not
  say the run is a highlight, so the theme could not give it geometry or a
  variant, the forced-colours fallback would have nothing semantic to target,
  and arbitrary painted spans would be indistinguishable from deliberate
  formatting.
- **Geometry saved per selection.** Store padding and border radius with each
  applied highlight. Rejected: every selection would freeze one Installation's
  look into content that another Installation must render under its own visual
  identity, and changing the geometry later would require rewriting stored
  pages. Authors should not have to choose pixels to make a phrase readable.
- **Geometry in global settings.** Add an Installation setting (or settings
  screen) for highlight padding and radius. Rejected: geometry is a theme
  concern, the project has no formal theme editor and none is in scope, and
  storing it in settings would still tie a document to an Installation-specific
  value that a theme stylesheet can already express. CSS variables with
  fallback defaults give a future theme the same override point with no new
  model or database field.
- **Reusable classes or named styles in the document.** Persist a class name
  pointing at a library of highlight styles. Rejected: a stored class couples
  content to one Installation's stylesheet, requires a style-definition model
  that does not exist, and lets an author pick one Installation's look as
  content. The optional semantic `variant` attribute keeps the extensibility
  without storing presentation. (A class of Style variables is valid on a
  Block root per ADR-0045, where the class belongs to the block and declares
  variables; an inline run has no such block root.)

### Paired line-height default

- **Store the paired line height in the document.** Write the ratio beside the
  font size whenever a preset is chosen. Rejected: stored defaults go stale when
  a preset's ratio changes, and the editor can no longer tell an explicit
  override from a derived value, so reset cannot mean "follow the preset".
- **Fixed rem or px paired values.** Rejected: a fixed length does not scale
  when the font size changes at a Breakpoint or with a custom size. Unitless
  ratios scale with the font size and match Tailwind v4's pairing, which the
  authoring workflow is modelled on.
- **Pair by equivalent computed value or unit conversion.** Rejected: converting
  units to recognise a preset would guess an author's intent and create hidden
  coupling between the presets and every custom value. Exact value-and-unit
  matching keeps the rule predictable; a custom size stays unset unless the
  author overrides it.
- **Treat override presets as another derived mode.** Rejected: choosing a named
  leading such as `tight` is a deliberate deviation from the paired default, so
  it must write an explicit override that stays visible and survives a font-size
  change. A second derived value would blur reset and cascade behaviour.
- **A new styling channel for line height.** Rejected: the responsive
  line-height variables and stylesheet ladder already exist and are consumed by
  every Typography block. Deriving values before they enter that pipeline keeps
  canvas and page in parity with no new CSS mechanism.

## Consequences

- No Prisma schema change, no content migration, no API change. Documents with
  no highlight and no font-size preset render as before. A document that
  already uses a font-size preset gains its paired line height wherever it has
  no explicit override, and a 6XL heading gets its matching pair; that visible
  change is the intended additive behaviour, not a rewrite of stored content.
- Stored highlight content stays portable: another Installation supplies its
  own `--highlight-padding` / `--highlight-radius` and can reshape every
  highlight without touching a stored document. Until a formal theme system
  exists, the fallback values reproduce the legacy hero's pill geometry.
- The extension is shared by the editor and public render configuration, and
  the derivation sits in the shared Style-variable renderer, so the canvas
  cannot display one geometry or line height while the published page emits
  another. Existing render-pipeline parity and stylesheet tests pin both
  contracts.
- Because paired defaults are derived, changing a preset ratio updates every
  unoverridden block automatically. An author who wants a different rhythm
  writes one explicit override and keeps control of it across font-size
  changes.
- `docs/puck-canvas.md` documents the second toolbar colour control and the
  sidebar checklist includes Decoration and the Line height control's place in
  Typography.
- Terminology: `GLOSSARY.md` → "Inline highlight", "Paired line-height
  default", alongside "Style variable", "Breakpoint", "Block root" and "Content
  field".
