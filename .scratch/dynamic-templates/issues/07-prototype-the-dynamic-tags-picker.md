# Prototype: the dynamic tags picker

Type: prototype
Status: resolved
Blocked by: 02, 04

## Question

**How does the typed, per-field dynamic tags picker present itself in the Puck canvas?**

A cheap, concrete artifact to react to (throwaway, not production code): a field — custom or an ornament of a native one — with a "dynamic" button that opens a picker of **only the sources compatible** with that field:

- **image** field → image sources only (post cover, product cover, gallery item, the settings logo);
- **text** field → title, price, site title, email…;
- **link** field → entity URL, pages, external (consistency with SmartLink).

Coherence constraints: the composition decision ("Composing free text and dynamic values") and the fork's real capabilities (findings on `research/puck-fork`). Visual reference: the Elementor screenshot described in the "Elementor attachments from the user" ticket (button inside the field, sources grouped by context).

Call `prototype`; link the artifact (branch/URL) from the ticket as an asset. No merge.

## Comments

- 2026-12-28 — Artifact built and handed over for reaction; **status stays `claimed`** until the user picks a direction. Branch [`prototype/dynamic-tags-picker`](https://github.com/fedehub93/pictures-writers/tree/prototype/dynamic-tags-picker), commit `c224742e`, README at `src/puck/prototype/dynamic-tags-picker/README.md`. Three structurally different pickers on one route, `?variant=` + floating bar: **A** in-field `{}` button + grouped popover (Elementor's shape), **B** `[Custom | Dynamic]` dual-mode fields with inline source lists (Shopify's shape), **C** keyboard-first `{{` typeahead + global `Ctrl+K` palette. The same mock `puckData` (ADR-0058 shapes) is edited through all three, with a live JSON panel proving storage is UI-independent; the canvas resolves against a switchable sample post; the amber "unrecognized token" line surfaces the save-time strictness fog item in situ. Run: `npm run dev:agent` → `/admin/prototype/dynamic-tags-picker/?variant=A` (probe user, `.env.agent`). Verified headless: all three variants 200 with zero page errors; the heading token resolves against the sample entity on the canvas. Working tree left on the branch, dev server left running.

## Answer

Resolved 2026-12-28 — the user reviewed the prototype (all three variants, live) and gave the verdict:

1. **The picker is A's popover.** Every compatible field carries a small dynamic button inside its control; it opens a popover of **only the sources compatible with that field**, grouped by context (Post / Site), each row previewing its value against the sample entity. Whole-value fields (image, link target) swap to exactly one source and display it as a chip/badge in place of the authored value; on the canvas the button joins the inline toolbar. B's dual-mode `[Custom | Dynamic]` fields and always-visible inline lists are **discarded**.
2. **C's `{{` typeahead is kept as the keyboard entry point, opening the same popover**: typing `{{` in a text field (or in the canvas content) opens A's grouped, previewed popover at the caret — not C's flat search-first list. Two triggers, one picker presentation. (The `Ctrl+K` global palette is not carried forward.)
3. **Save-time validation = warn.** Hand-typed tokens outside the closed registry are not blocked; the save flow shows a non-blocking warning naming the unrecognized tokens, while rendering keeps the ADR-0058 fail-safe (literal text). This closes the fog item "save-time validation strictness".
4. No further Elementor screenshots are needed for the spec; the user will consult them directly during implementation.

For the spec ("Assemble the final spec"): one popover component — typed per field kind, grouped by context, sample-value previews, search — with two triggers (the in-field/canvas button and the `{{` typeahead); whole-value fields render the chip; a save-time warn pass lists unrecognized tokens. Raw-while-editing and the resolved-preview line stand as prototyped (they implement ADR-0058/0059). The prototype itself stays on branch `prototype/dynamic-tags-picker` (commit `c224742e`) as the visual reference; nothing merges.
