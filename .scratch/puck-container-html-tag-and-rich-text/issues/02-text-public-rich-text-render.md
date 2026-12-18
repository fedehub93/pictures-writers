# 02: Clean public rich-text renderer — Text block walking skeleton

**What to build:** The public Puck render path installs a public-only rich-text field transform that replaces Puck's static rich-text shell for the Text block. A published Text block renders its paragraphs inside its root with no `_RichTextEditor_` CSS-module wrapper and no `.rich-text` wrapper: `<div><p>…</p></div>`. Marks, inline links and highlights are preserved, empty content renders an empty root with no placeholder or wrapper, and server-rendered markup matches the hydrated markup. The editor canvas keeps its existing rich-text wrapper, inline editing, toolbar and selection unchanged. This ticket establishes the public-only seam for the Text block; Heading stays on Puck's current renderer until ticket 04.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The public render path uses a public-only rich-text transform configured where the public render config is assembled; the editor config, field descriptors and editor transform stay unchanged.
- [x] The public Text block emits its paragraphs under the block root without the `_RichTextEditor_` wrapper class and without the `.rich-text` wrapper div, keeping `<p>` elements, bold/italic marks, inline links (with the existing safe link allow-list behaviour) and inline highlights.
- [x] Empty Text content publishes an empty root with no wrapper divs and no placeholder, preserving today's size and behaviour.
- [x] Server-rendered and hydrated rich-text markup are identical (no SSR fallback that emits the old wrappers or raw stored HTML while the client emits clean markup), and the public path keeps using the shared rich-text schema normalization rather than direct injection of the stored string; no new sanitizer dependency is added.
- [x] Shared stylesheet selectors that depend on the removed public `.rich-text` wrapper are adapted so published Text blocks keep the same paragraph rhythm, first/last-child margins and typography; editor-only wrapper rules keep working in the canvas.
- [x] The editor canvas rich-text editing experience for Text (caret, text editing mode, formatting toolbar, action bar, click selection, drag) is unchanged and its existing tests stay green.
- [x] Tests render Text through the public Puck `<Render>` path and assert the exact public DOM (no wrapper class or wrapper divs, paragraphs preserved, marks/links/highlights, empty content, SSR/hydration agreement); existing rich-text and render-parity tests stay green and are updated only where they pinned the removed wrappers.
- [x] A browser probe against the agent database verifies the published Text block has no editor wrapper class, no `.rich-text` wrapper and no `contenteditable`, renders with the same visual spacing as the canvas, and has zero page errors; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope for this ticket: Heading phrasing-content output (ticket 04) and changes to the editor canvas rich-text structure.
- The public seam must let ticket 04 add Heading behaviour without introducing a second transform path. Heading must keep rendering as today between this ticket and ticket 04.
- Document the public/canvas markup divergence in the canvas guide and the relevant ADR as part of this ticket or ticket 04, keeping the rich-text notes aligned.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-18 — commits `159b6eb9`, `d5ab389c`**

Added the public-only `richtext` field transform in `src/puck/fields/rich-text/public-render.tsx`, installed on the public `<Render>` in `src/puck/render-config.tsx`. It normalises stored values through the shared rich-text schema and extensions (safe link allow-list included) and returns a marker that `Text`'s root renders as clean HTML, so published Text is `<div><p>…</p></div>` with no `_RichTextEditor_`, `.rich-text` or `contenteditable`. Heading stays on Puck's static shell for ticket 04. The shared stylesheet moves whitespace, empty-paragraph and cleared-block rules onto `.puck-rich-text`; the canvas editor wrapper is unchanged. `@tiptap/html` is declared directly (it was already installed through `@puckeditor/core`), no sanitizer dependency was added, and `docs/puck-canvas.md` plus ADR-0041 record the public/canvas divergence. Tests cover exact public DOM, marks/links/highlights, unsafe links, empty content, SSR/hydration agreement and updated stylesheet rules.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run check:doc-citations` — 109 docs, 0 broken citations
- `npm run test:run` — 364 files, 3426 tests passed
- `npm run build:agent` — passed
- Browser probe against the agent database (`/probe/` and builder canvas, Text `#probe-hover`): public `innerHTML` `<p>Probe paragraph</p>`, no `.rich-text`, no editor wrapper class, no `contenteditable`, no placeholder; public and canvas computed spacing matched (root and paragraph height `24px`, font-size `16px`, line-height `24px`, zero margins/padding); zero page errors.
