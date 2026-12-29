# What the Puck fork offers for dynamic tags

Type: research
Status: resolved
Blocked by: —

## Question

What does `@puckeditor/core` 0.24 (the Puck fork; reference clone v0.24.0 in `.reference/puck` in the main repo, installed package in `node_modules`) offer for building **typed dynamic tags** in the editor? Specifically:

1. **Custom field components**: how a custom field registers in the config, what it receives (props, `onChange`), examples already in the main repo (`src/puck/fields/`, the forms builder).
2. **Ornamenting native fields**: is it possible to add a "dynamic" button inside/right of a native field (Textarea, Image) without forking the field rendering? Hooks, plugins or APIs available in the clone; what the repo's custom editor shell already does (`src/puck/editor-shell.tsx`).
3. **Puck's `templates` option**: what it really does (clone code + docs), and whether it is reusable for our page templates or meant for something else (*canvas content* templates, not page types).
4. **External data patterns**: `resolveData`/`resolveFields`/per-component `data`, document metadata, and how the repo uses `src/puck/collection-preview.ts` + the server renderer (`LatestPosts`/`Reviews`): is the pattern extendable to "sample entity for template" (the user picks the post/product shown in preview)?
5. **Fork vs app**: what requires changes to the `@puckeditor/core` fork and what lives in the app; risks on a fork upgrade (the repo already fork-shells `editor-shell`, region palettes, etc.).

Read the real code (the `.reference/puck` clone, not the minified `dist`) and `docs/puck-canvas.md` in the main repo; upstream docs only as a complement. Distinguish facts verified in code from suppositions.

Output: findings on the throwaway branch `research/puck-fork`, file `.scratch/dynamic-templates/research/puck-fork.md`. Branch never merged, no PR. The project context is in the [map](../map.md).

## Answer

Resolved 2026-12-28 via a research subagent. Full findings: branch [`research/puck-fork`](https://github.com/fedehub93/pictures-writers/tree/research/puck-fork), file `.scratch/dynamic-templates/research/puck-fork.md`, commit `7ccad674`. Synthesis:

1. **`@puckeditor/core` is not a private fork**: it is Puck upstream rescoped to the `puckeditor` org (v0.24.0 clone, 0.24.2 installed, the repo pins `^0.24.2`). "Changing the fork" today would mean creating one.
2. **Typed dynamic tags need zero core changes**: every needed seam is either already used by the repo (custom fields, the `metadata` pipeline, SmartLink resolution at hydration) or shipped and unused (`AutoField` composition, `resolveFields`, `fieldTransforms`).
3. **Custom fields**: they receive `{ field, name, id, value, onChange(value, uiState?), readOnly }` (+ `Label`/`label`/`labelIcon` at runtime) and can use `createUsePuck()` — rich enough for an Elementor-style picker. The repo's SmartLink field is the closest precedent (typed union in `puckData`, draft-in-dialog, resolution at publish).
4. **Ornamenting native fields without a fork is possible** (`overrides.fieldTypes` wraps the default control as `children`; `overrides.fieldLabel`; `renderFields`) — but the repo's panel grammar already forbids native fields in the sidebar, so the dynamic toggle goes inside the existing custom fields, app-side.
5. **Puck 0.24 has no `templates` option at all**: `ConfigInternal` is only `{categories, components, root}`; the only "Template" is a userland demo block. Page-type templates are a **purely app-side** concept (pre-seeding `initialData.puckData` in the builder). The map's premise was wrong — corrected.
6. **External data**: `resolveData`/`resolveFields`/`external` exist but are per-instance; the repo deliberately uses the metadata-snapshot pattern (zero fetches in the canvas). The "sample entity for template" extends the snapshot app-side, with a real gap: the snapshot is read once when the builder opens — it must be widened (scanning sample ids in the saved `puckData`, or a broader read with a cap).
7. **Upgrade risk**: it sits in the app's existing deep couplings (custom shell, text-edit gate, action-bar override, canvas stylesheet), not in anything dynamic tags add. Upstream labels the overrides API "highly experimental": the 0.24→0.25 diffs on `Overrides`/`AutoField`/`ActionBar` are the highest-risk point of any upgrade.

**Open questions that remain for the downstream tickets**: the UX of changing the sample entity (reload vs a small editor API — cuts against the no-fetch-in-canvas rule → "Resolution pipeline, cache and security" and "Prototype: the dynamic tags picker"); whether v1 needs inline tags in rich text (→ "Composing free text and dynamic values"); reuse of the automations `{{ }}` engine (already in the fog, → "Composing free text and dynamic values" / "Resolution pipeline, cache and security").
