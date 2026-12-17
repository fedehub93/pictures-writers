# 01: Exclusive style-group accordions in the Puck properties panel

**What to build:** Inside the shared `styles` field on every block and document root, the style-group accordions (Layout, Size, Spacing, Typography, Decoration) behave as one exclusive accordion set. Opening a closed style group closes the previously open one, clicking the open group closes it (`collapsible`), and all style groups start closed on first render and after a block/root selection change. Content fields and all other non-style accordion fields remain independent and keep their current defaults.

**Blocked by:** None.

**Status:** done

**Related:** `.scratch/puck-visual-states/issues/08-restore-style-group-rows.md` — both touch `src/puck/utils/style-base-field.tsx`; preserve ticket 08's row padding and separators.

## Context

Each style group field wraps its controls with `withAccordionField`, creating its own Radix `<Accordion type="single" collapsible>` root with a single item. Because `type="single"` only coordinates items within one root, five separate roots currently allow any number of groups to stay open at once. `createStyleBaseField` already renders all groups for one block/root and passes extra props to each group render, so it can own which group is open. Puck keys each field by its block/root id, so selecting another block/root remounts the field and resets local state.

Existing default-open behavior outside `styles` must stay as is: fields built with `withContentField` (Brand/Button/Copyright/LatestPosts/LinkList/Navbar/Reviews/SearchBar content, TopBar settings) and `IconField`/`LinkField` default open; `ImageField`, `FormField`, `NavbarStyleField` and all style groups default closed. All of those non-style accordions remain independent from the style groups.

ADR-0044 (`docs/adr/0044-size-and-spacing-style-fields.md`) currently states that Size and Spacing "open and close independently"; that statement must be revised because style-group accordions inside `styles` become exclusive.

## Acceptance criteria

- [x] In the `styles` field on every block and every document root, at most one style group is open at a time.
- [x] Opening a closed style group closes the previously open style group; clicking the open group's trigger closes it, leaving all style groups closed.
- [x] All style groups start closed on first render and after switching the selected block or root; no open-group persistence or preference storage is introduced.
- [x] Content fields (`withContentField`), `IconField`, `LinkField`, `ImageField`, `FormField`, `NavbarStyleField` and any other non-style accordion keep their current `defaultOpen` behavior and remain independent: opening or closing a style group does not close or open them.
- [x] The implementation uses local controlled open-group state in the shared styles adapter (`createStyleBaseField` / `src/puck/utils/style-base-field.tsx`) passed to group fields through an optional controlled mode in `withAccordionField`, keeping the existing separate Radix accordion roots (no refactor to a single shared Accordion root).
- [x] `withAccordionField` remains uncontrolled and backward compatible when no controlled open state is supplied; `withContentField`, content fields, non-style fields and the legacy single-group style fields behave unchanged.
- [x] The ticket 08 row presentation (per-group padding, separators, wrapping) is preserved, and the shared `styles` field still reads/writes `styles.base` and `styles.states` with no data-shape change.
- [x] Normal/Hover state selection, per-group state preview and the transition-duration slider behavior are unchanged.
- [x] A test with real accordions (not the `withAccordionField` mock used by the four existing style-field suites) renders `createStylesField` for a representative block/root, opens one style group, verifies the previous group closes, verifies clicking the open trigger closes it, verifies all groups start closed, and verifies a content/non-style accordion stays open independently.
- [x] `docs/adr/0044-size-and-spacing-style-fields.md` gets a revision note explaining that style groups inside the single `styles` field now open one at a time (exclusive/collapsible) while the rest of the field order, controls and breakpoint behavior is unchanged; no new ADR and no `GLOSSARY.md` change is needed.
- [x] `npm run lint`, `npm run typecheck`, the full test suite, `npm run check:doc-citations` and `npm run build:agent` pass; the panel is checked manually on a block and on Page settings (exclusive open/close, collapsible, closed on selection change, content fields unaffected).

## Notes

- This is a panel interaction change only; it does not affect saved data, public rendering, style variables, migrations, Prisma or routing.
- Out of scope: keyboard arrow-key navigation shared across all group headers or a single wrapping `<Accordion>` root; keeping that as separate roots matches the existing structure and the agreed minimal change.
- Out of scope: changing `defaultOpen` for any content/non-style accordion or adding a user preference to allow multiple open style groups.
- Close the ticket with the usual `docs(<area>): close the <ticket> ticket` commit referencing the landing fix commit.

## Comments

**2026-12-17 — closed in `30919a4d`.** `createStyleBaseField` now owns local controlled open-group state (keyed by field id so a selection change resets it) and passes `accordionOpen` / `onAccordionOpenChange` to each group through the optional controlled mode added to `withAccordionField`; fields without controlled props stay uncontrolled with their existing `defaultOpen`. Opening a style group closes the previous one, clicking the open group closes it, and all groups start closed; the ticket 08 row padding and separators are preserved. Added `style-group-accordions.test.tsx` with real Radix accordions (exclusive open/close, collapsible, start closed, selection reset, root field, content field independence, row presentation), updated `layout-css-id-field.test.tsx` to mount the now-stateful styles render as a component, and added the 2026-12-17 revision note to ADR-0044.

Verification: `npm run lint` (0 errors, 253 existing warnings), `npm run typecheck` (passed), full test suite (353 files, 3260 tests passed), `npm run check:doc-citations` (108 docs, 0 broken), `npm run build:agent` (passed). Browser probe in the agent environment (`builder-probe` session against the probe page): Page settings and Text/Heading blocks started with all style groups `aria-expanded=false`; opening Layout closed Spacing and vice versa, clicking the open group closed it, and switching block selection reset all groups closed. With a temporary Button block in the agent page, its default-open Button content accordion stayed open while Size opened, toggled independently when clicked, stayed open while Spacing replaced Size, and the style groups stayed closed after selection changed away (agent page reseeded afterwards). Code review (Standards and Spec axes) returned no findings.