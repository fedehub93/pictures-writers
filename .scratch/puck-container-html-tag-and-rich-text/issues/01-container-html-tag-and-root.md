# 01: Container HTML tag choice and semantic root

**What to build:** The Container gets an optional **HTML tag** choice in its Layout group beside the CSS ID. The control offers **Default** plus `div`, `section`, `article`, `aside`, `header`, `footer`, `main`, `nav` and `a`. Choosing a tag becomes the Container's Block root element while keeping its box, classes, style variables, CSS ID, animation and canvas drag/selection behaviour. Default, absent or malformed values keep the native `div`, so existing Containers render byte-identically. The control is available only on the Container; no other block gains an HTML tag property and the document roots do not expose it. This ticket delivers the semantic tag selection only, not yet the anchor/link behaviour.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The HTML tag is an optional, non-responsive value stored alongside the CSS ID in the Container's Layout value, with the closed union `"default" | "div" | "section" | "article" | "aside" | "header" | "footer" | "main" | "nav" | "a"`. Absent, `"default"` and unknown values all resolve to the native `div`; only explicit non-default choices are stored.
- [ ] The Layout group is shared by blocks, so the control is enabled through a per-block option (same pattern as the existing container-controls and CSS ID toggles), not through a new Container-only accordion. The control sits beside CSS ID and uses the existing panel control styles.
- [ ] The shared Container render path used by canvas and public page emits the chosen root element, keeping the single-root contract: classes, layout classes, style variables, CSS ID, animation class and the editor drag/selection ref all stay on that one root with no wrapper added.
- [ ] Choosing a non-default tag changes the root element in both the editor canvas and the published page; the box and appearance are unchanged and selection/drag keep working in the canvas.
- [ ] Default/absent/malformed tags render byte-identically to today in canvas and public page; no migration, Prisma schema change or API change is introduced.
- [ ] Tests cover the Layout field's per-block visibility (shown only where enabled, hidden for the document root and other blocks), sparse storage in the Layout value, the default/unknown fallback, root tag rendering and single-root composition in both render paths, and the existing parity guards stay green.
- [ ] A browser probe against the agent database verifies that a Container set to a non-default tag (e.g. `section`) renders that tag in the canvas and public page, stays selectable and draggable, and keeps its authored styles; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope for this ticket: the `a` tag's Link field and whole-block link rendering (ticket 03), and the nested-link warning (ticket 05).
- Keep the root-tag abstraction reusable by ticket 03 so the anchored Container extends it instead of adding a parallel render path.
- Close the ticket following the local issue-tracker protocol after verification.
