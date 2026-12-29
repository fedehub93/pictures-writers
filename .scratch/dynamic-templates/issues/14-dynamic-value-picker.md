# 14: The dynamic-value picker

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the editor-facing picker, exactly as the prototype verdict fixed it (branch `prototype/dynamic-tags-picker`, commit `c224742e`, the visual reference — never merged). One popover, two triggers: the small dynamic button inside every compatible field (and on the canvas inline toolbar), and the `{{` typeahead opening the **same** popover at the caret. The popover lists only the sources compatible with that field kind, grouped by context (Post / Product / Category / Site), each row previewing its value against the sample entity, with search. Whole-value fields (image, link target) display the chosen source as a chip/badge in place of the authored value. In Content fields the token stays plain text in the Tiptap document and renders as a chip through a **view-only ProseMirror decoration** — zero schema change — with existing marks (bold, highlight, link) applying to it as to any text. Saving validates with a **non-blocking warning** naming hand-typed tokens outside the closed registry; rendering keeps the fail-safe literal.

**Blocked by:** 13 (Source inventory and canvas sample entity).

**Status:** ready-for-agent

- [ ] The popover lists only the field-compatible sources, grouped by context, each previewing its sample value, searchable
- [ ] Both triggers — the in-field/canvas button and the `{{` typeahead at the caret — open the same popover
- [ ] A whole-value field shows its chosen source as a chip; text fields mix free text and tokens
- [ ] Tokens render as chips in Content fields via the view-only decoration; marks apply to them; the document stores plain text
- [ ] The save flow warns, naming unrecognized tokens; the published render stays fail-safe literal
- [ ] The Puck suites pass and the builder probe verifies the popover end-to-end in the real editor
