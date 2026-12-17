# 08: Restore style-group rows in the Puck properties panel

**What to build:** The style groups inside the shared `styles` field (Layout, Size, Spacing and optional Typography and Decoration) must once again look like separate Puck field rows: each group has the same `--puck-space-4` (16px) padding as a top-level field row, and every group after the first is separated by a full-width 1px top border (`var(--puck-border-width-regular) solid var(--puck-color-border)`). This is a presentation-only restoration of the pre-regression panel look; the single `styles` field and `styles.base`/`styles.states` document shape stay unchanged.

**Blocked by:** None.

**Status:** done

**Related:** `.scratch/puck-style-panel-accordions/issues/01-exclusive-style-group-accordions.md` — also touches `src/puck/utils/style-base-field.tsx`; keep the row presentation and separators intact when implementing that ticket.

## Context

Tickets 02 and 03 (`6d65d808`, `19a14a4f`) consolidated `layout`, `size`, `spacing`, `typography` and `decoration` from separate top-level fields into one custom `styles` field. Both tickets said the blocks and roots "keep their current editor controls", and no fixture or browser check covered the panel appearance.

Puck wraps each top-level field row in `.PuckFields-rows > *`, which applies `padding: var(--puck-space-4)` and a `border-top` between rows (`.PuckFields--wrapFields`). With all groups now rendered as a Fragment inside one custom field (`createStyleBaseField` in `src/puck/utils/style-base-field.tsx`), that wrapper applies once for the whole `styles` field; `withAccordionField` also sets `AccordionItem` to `border-0` and `AccordionTrigger` to `py-0`, so the accordion rows touch without padding or separators.

All 16 blocks and the root use `createStylesField`; the single-group exports (`LayoutField`, `DisplayOnlyLayoutField`, `RootLayoutField`, `SizeField`, `SpacingField`, `TypographyField`, `DecorationField`, `createSizeField`) are now consumed only by tests. Production mounts the panel with `Puck.Fields` using Puck's default `wrapFields = true` and no `fields` / `renderFields` override.

## Acceptance criteria

- [x] Every style group inside `styles` renders inside its own row element, using Puck's tokens (`--puck-space-4`, `--puck-border-width-regular`, `--puck-color-border`) rather than hard-coded pixel values.
- [x] Each row has the same 16px padding as a Puck top-level field row, cancelling the single custom-field wrapper's padding and reapplying it per group so there is neither missing nor doubled inset.
- [x] Every group after the first has a full-width 1px top border matching Puck's inter-field separator; the first group has no top border.
- [x] The look applies to all blocks and all document roots (Page settings, Header settings, Footer settings) and to the legacy single-group fields without double padding or a stray separator.
- [x] The fix lives in the styles adapter/presentation wrapper (e.g. `src/puck/utils/style-base-field.tsx`); `withAccordionField`, `src/shared/ui/accordion.tsx`, `puck-base.css` and global CSS are not changed.
- [x] Content fields and other non-style top-level fields keep their existing Puck row padding and separators unchanged.
- [x] The single `styles` prop, saved data shape, style-variable output, public render, Normal/Hover state controls and transition-duration slider behavior are unchanged.
- [x] A regression test renders `createStylesField` with real accordion group fields (without the `withAccordionField` mock used by the four existing style-field suites) and asserts that each group has its own row and that a separator starts from the second group; the test fails before the fix and passes after it.
- [x] A short code comment explains that the per-group padding/separator mirrors Puck's per-field row because all groups share one custom `styles` field, so a future Puck or adapter change is not silent.
- [x] `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass; the panel is checked manually on a representative block and on Page settings (row padding and separators match the pre-regression look).

## Notes

- Do not revert to separate top-level style fields or change ADR-0054's style tree; this is presentation only.
- Do not add an ADR or change `GLOSSARY.md` for this presentation fix.
- No migration, Prisma, routing or public-render changes are involved.
- `layout-css-id-field.test.tsx` looks up the reset button from the CSS ID input's immediate parent; wrap around each whole group, not inside group content.
- Close the ticket with the usual `docs(<area>): close the <ticket> ticket` commit referencing the landing fix commit.

## Comments

- 2026-12-17 - Commit `c052b8dd` (`fix(puck): restore style group rows in properties panel`).
  Wrapped every style group in `createStyleBaseField` in its own row element with Puck's `--puck-space-4` padding and, from the second group onward, a full-width top border using `--puck-border-width-regular` and `--puck-color-border`; the shared container cancels the single custom-field wrapper's padding with a negative `--puck-space-4` margin so each group row restores the inset once and the first group has no separator. The change is presentation-only in `src/puck/utils/style-base-field.tsx`; `withAccordionField`, `accordion.tsx`, `puck-base.css` and global CSS are untouched, and the single `styles` prop plus `styles.base`/`styles.states` data and state behavior are unchanged. Added `style-group-rows.test.tsx`, which renders `createStylesField` and the legacy `LayoutField`/root fields with real accordions and asserts per-group rows, padding, first-row borderlessness, separators from the second row and the wrapper-padding cancellation; verified it fails against the pre-fix adapter and passes with the fix.
  Verification: `npm run lint` (0 errors, 253 existing warnings), `npm run typecheck` (passed), `npm run test:run` (352 files, 3254 tests passed), `npm run build:agent` (passed). Browser probes against the agent database only: on Page settings and on the Heading block, all style groups rendered in their own 16px-padded rows with the wrapper margin computing to `-16px`, the first group's top border `0px` and every later group `1px solid rgb(220, 220, 220)`, while the non-style content field kept its existing `16px` padding and border state; zero page errors.
