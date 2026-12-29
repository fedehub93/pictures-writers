# 14: The dynamic-value picker

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the editor-facing picker, exactly as the prototype verdict fixed it (branch `prototype/dynamic-tags-picker`, commit `c224742e`, the visual reference — never merged). One popover, two triggers: the small dynamic button inside every compatible field (and on the canvas inline toolbar), and the `{{` typeahead opening the **same** popover at the caret. The popover lists only the sources compatible with that field kind, grouped by context (Post / Product / Category / Site), each row previewing its value against the sample entity, with search. Whole-value fields (image, link target) display the chosen source as a chip/badge in place of the authored value. In Content fields the token stays plain text in the Tiptap document and renders as a chip through a **view-only ProseMirror decoration** — zero schema change — with existing marks (bold, highlight, link) applying to it as to any text. Saving validates with a **non-blocking warning** naming hand-typed tokens outside the closed registry; rendering keeps the fail-safe literal.

**Blocked by:** 13 (Source inventory and canvas sample entity).

**Status:** done

- [x] The popover lists only the field-compatible sources, grouped by context, each previewing its sample value, searchable
- [x] Both triggers - the in-field/canvas button and the `{{` typeahead at the caret - open the same popover
- [x] A whole-value field shows its chosen source as a chip; text fields mix free text and tokens
- [x] Tokens render as chips in Content fields via the view-only decoration; marks apply to them; the document stores plain text
- [x] The save flow warns, naming unrecognized tokens; the published render stays fail-safe literal
- [x] The Puck suites pass and the builder probe verifies the popover end-to-end in the real editor

## Comments

**2026-12-29 - landed in `a6e27fcc`** (`feat(templates): ship the dynamic-value picker`, branch `feat/dynamic-templates-13-source-inventory-canvas-sample`).

What landed:

- **One picker, two triggers** (`src/puck/fields/dynamic-values/`): `DynamicSourcePopover`/`DynamicSourceCommand` list only field-compatible sources grouped by context (Post / Product / Category / Site) in the fixed order, with sample previews and search. The in-field `{}` button and the `{{` typeahead share the same component in both the properties panel (`DynamicTextInput`) and the canvas rich-text toolbar (`DynamicRichTextControl`), inserting plain-text tokens at the caret or replacing the whole value through the link/image unions.
- **Whole-value fields**: `ImageField` and `LinkView` store one `DynamicImageRef`/`DynamicLinkRef` and show the chosen source as a chip with its sample preview; static link targets refuse token text and never show a resolved preview.
- **Content fields**: `DynamicTokenChip` is a view-only ProseMirror decoration added to the editor descriptor only; the stored Tiptap document stays plain text and existing marks apply to tokens as to any text.
- **Save warning**: both the page and template save/publish flows run the non-blocking `warnUnrecognizedDynamicTokens` check and name every key outside the registry; unrecognized tokens still render as literal text through the fail-safe resolver.
- **Canvas preview**: a shared `withDynamicPreview` wrapper resolves template sample props and normal-page settings tokens/whole-value unions with the same pure resolver as the published hydrate pass; the normal Page builder passes settings sources + values, and Site regions no longer receive unresolvable settings sources.
- **Probe fixture**: `scripts/seed-agent.ts` adds an Image block to the probe template; `scripts/probe-steps/dynamic-value-picker.json` asserts groups/previews/search, both triggers in Content and sidebar fields, the link chip with canvas href, the image chip, and the save warning/success toasts with `waitFor`.

**Code review (two-axis, standards + spec).** Findings closed before the amend: the shared typeahead helper ignores single braces and carets inside already-closed tokens (`findOpenDynamicTokenFragment` also receives the text after the caret); the probe uses failing `waitFor` assertions and also exercises search, grouping, previews and the image chip; static link targets reject tokens and hide the resolved preview; standards cleanup (path-alias import, `PANEL_CONTROL` fill, single `DYNAMIC_SOURCE_GROUPS` const, shared `toLinkValue`/`toLinkProps`, removed unused `hasCompatibleSources`). Judgement calls left as-is: `template/preview.tsx` stays as the documented template-facing facade, and the save-warning fallback key lists remain secondary to the metadata catalog.

**Verification output.** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` 113 docs, 0 broken citations; `npm run test:puck` 95 files, 1167 tests, 0 failures; `npm run test:run` 391 files, 3743 tests, 0 failures; `npm run build:agent` compiled successfully (only the pre-existing `.media-storage` trace warning); `npm run agent:seed` + `node --env-file=.env.agent scripts/builder-probe.mjs --url .../admin/page-templates/<id>/ --steps scripts/probe-steps/dynamic-value-picker.json --server` passed all 53 steps with 0 page errors (then `npm run agent:seed` reset the fixture; the pre-existing untracked `.scratch/security/` directory was left untouched).
