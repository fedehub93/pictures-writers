# PROTOTYPE — the dynamic tags picker (throwaway, never merged)

Answers the wayfinder ticket **“Prototype: the dynamic tags picker”**
(`.scratch/dynamic-templates/issues/07-prototype-the-dynamic-tags-picker.md`):
*how does the typed, per-field dynamic-values picker present itself in the
Puck editor?*

Three structurally different answers, on one route, switched with the floating
bottom bar (or `←`/`→`, or `?variant=` in the URL):

| Variant | Name | The bet |
| --- | --- | --- |
| A | In-field popover | Elementor's shape: a small `{}` button inside every compatible field, opening a popover of only the compatible sources, grouped by context, each previewing its value. Whole-value fields swap to a chip. On the canvas the button joins the inline toolbar. |
| B | Dual-mode + inline list | Shopify's shape: whole-value fields declare `[Custom \| Dynamic]` in the header; dynamic mode turns the field into the source list itself. Text fields get a “+ Dynamic value” expander under the control. No overlays anywhere. |
| C | Typeahead + palette | Keyboard-first: type `{{` in a text field to open a flat, filtered, keyboard-navigable typeahead; whole-value fields get a “Make dynamic…” link and the global `Ctrl+K` palette. Fields always show the raw stored value. |

## Run it

```bash
npm run agent:env && npm run agent:seed   # once
npm run dev:agent                         # then open:
```

<http://localhost:3000/admin/prototype/dynamic-tags-picker/?variant=A>

Sign in as the probe user (`PROBE_ADMIN_EMAIL` / `PROBE_ADMIN_PASSWORD` in
`.env.agent`). Nothing is persisted: the doc, the sample posts, the media and
the pages are all hardcoded mocks, resolved through a miniature of the
ADR-0058/0059 semantics (closed `{{ sourceKey }}` grammar, fail-safe literal
rendering, whole-value unions, resolution against the sample entity).

## What to react to

- **Where the affordance lives**: inside the control (A), in the field header
  and body (B), on the keyboard (C).
- **The source list**: grouped popover with previews (A), always-visible radio
  rows (B), flat search-first (C).
- **A dynamic whole-value field**: chip + resolved value with a badge (A),
  explicit mode + list (B), raw `source:` line + palette (C).
- **Mixed text**: the token is inserted at the caret; the resolved preview line
  shows what the canvas renders. Toggle **Show stored values** on the canvas to
  see chips instead of resolution.
- **The same `puckData` everywhere**: open the **puckData** panel in the bottom
  bar and flip variants — the stored format never changes; only the UI does.
- **The amber warning line**: hand-type a bogus token (e.g. `{{ post.titl }}`)
  — today it renders as literal text (ADR-0058's fail-safe). Should save-time
  validation warn? That is the open fog item, decided with this prototype.

## Deliberate simplifications

The canvas is a mock of the builder's columns, not the real iframe; the heading
stand-in is a plain contenteditable, not Tiptap (token chips while editing are
out of scope here — ADR-0058 already fixes them as a view-only decoration);
variant C's canvas typeahead is mouse-driven (the panel inputs carry the
keyboard navigation); the media library and page list are hardcoded.
