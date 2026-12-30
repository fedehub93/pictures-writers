# 06: Post detail block polish — Post terms, Widget sidebar, Newsletter

**What to build:** Polish three `POST_DETAIL` template blocks to match the published page and the editorial expectations: (1) Post terms drops the legacy `.tags` separator lines and bottom margin on both canvas and live, decoupled from the legacy widget; (2) Widget sidebar is sticky in the backend canvas through native CSS sticky with the same visual behaviour as live, while live keeps `react-sticky-box`; (3) Newsletter drops the legacy `.snippet` outer border on both canvas and live, with its starting box look expressed as Style variables (ADR-0045).

**Blocked by:** 02, 03, 05

**Status:** done

- [x] Post terms drops the separator lines and the bottom margin on both canvas and live, keeps the vertical padding and the live flex alignment, and no longer uses the legacy `.tags` utility; the legacy tag widget and `PostBottom` stay unchanged.
- [x] Widget sidebar is sticky in the editor canvas without diverging markup: the root carries `puck-sidebar-sticky` on both paths, `puck-base.css` applies native CSS sticky in the canvas only (`top: 0`, since the canvas has no site header), and live keeps `react-sticky-box` (`offsetTop` 100, `offsetBottom` 20).
- [x] Newsletter drops the legacy `.snippet` outer border on both canvas and live; the root carries `puck-deco` and the `puck-newsletter-box` class of Style variables for padding, background and radius, with an inner wrapper for the flex column layout; the legacy newsletter widget stays unchanged.
- [x] The canvas-only `!important` sticky override of Puck's imperative `style.position = "relative"` is recorded as an exception in `CODING_STANDARDS.md` contract 2, with the reason beside the rule.
- [x] Tests cover the new Post terms classes/absence of separator and margin, the sidebar canvas sticky rule and markup parity, and the Newsletter box class/variables and no-border markup; `docs/puck-canvas.md` is updated for all three blocks.
- [x] Verification: `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` 115 docs (1 untracked), 0 broken citations; `npm run test:run` 406 files, 3968 tests, 0 failures.

## Comments

**2026-12-30 — landed in `77716fea`** (`feat(puck): polish the post detail template blocks`), branch `feat/post-detail-blocks-06-block-polish`.

What landed:

- **Post terms**: `src/puck/blocks/PostTerms/render.tsx` renders the label row and chips with explicit classes (`flex w-full py-4`, label `mr-4 text-base font-bold leading-3`) instead of the legacy `.tags` utility. No separators (`border-y`) and no default bottom margin in canvas or live; the legacy `.tags` CSS and `src/shared/components/widget/tags.tsx` are untouched.
- **Widget sidebar sticky**: `StickyRoot` takes `editing`, disables the `react-sticky-box` node while editing, and adds `puck-sidebar-sticky` identically on both paths. `src/puck/styles/puck-base.css` applies native CSS sticky only to `[data-puck-component].puck-sidebar-sticky` with `position: sticky !important; top: 0;` (the canvas has no site header; live keeps `offsetTop` 100 / `offsetBottom` 20). The `!important` exception for Puck's imperative `style.position = "relative"` is recorded in `CODING_STANDARDS.md` contract 2.
- **Newsletter**: the block root drops the legacy `snippet` class and carries `puck-deco` plus `puck-newsletter-box`, whose `puck-base.css` rule declares the box padding, background and radius as Style variables after the resets (ADR-0045); the flex column layout moved to an inner wrapper. No outer border on canvas or live; the legacy newsletter widget is untouched.
- **Docs and tests**: `docs/puck-canvas.md` updated for the three blocks; block tests updated/added for the new classes, variables, CSS rule order and markup parity.

Code review (two-axis subagents against `HEAD` before landing):

- **Standards**: hard findings fixed — (1) the Newsletter root first used Tailwind property classes for width/padding/background/radius on the `.puck-dim`/`.puck-deco` scope, breaking the box contract and ADR-0045; replaced by the `puck-newsletter-box` Style-variable class plus an inner flex wrapper; (2) the `puck-sidebar-sticky !important` rule competed with Puck's inline `position: relative` without a recorded exception; the canvas-only exception is now documented in `CODING_STANDARDS.md` contract 2; (3) the newsletter guide prose claimed the property classes matched both paths and that Decoration adds a border; corrected with the Style-variable look. Judgement calls left: the Post terms label class string repeats between render and tests; the widget-sidebar tests rebuild the same collection metadata; `my-4` from the old `.snippet` class was dropped but was already overridden by `.puck-dim`, so no rendered change.
- **Spec**: no missing, partial or wrong requirements and no meaningful scope creep. Noted as harmless: dropping `.snippet`'s `my-4` produces no rendered change because `.puck-dim` resets margins.

Pre-existing modified `docs/marketing/README.md`, `docs/marketing/email/newsletter.md`, untracked `.scratch/security/` and `docs/marketing/strategy/piano-ripresa-2027.md` were left untouched.
