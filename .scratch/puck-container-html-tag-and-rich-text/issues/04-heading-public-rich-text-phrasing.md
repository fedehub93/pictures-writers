# 04: Heading public rich-text output as phrasing content

**What to build:** The clean public-only rich-text renderer from ticket 02 is extended to the Heading block. A published Heading emits only phrasing content inside its heading element: the editor wrapper divs are gone and paragraphs are flattened to inline content, with later paragraphs separated by `<br>` (so the default `<p>Heading</p>` becomes `<h2>Heading</h2>` and two paragraphs become `<h2>First<br>Second</h2>`). Marks, inline links and highlights are preserved; empty content is an empty heading root with no wrapper or placeholder; server-rendered and hydrated markup match. The editor canvas stays exactly as today (overlay portal, ProseMirror, `.rich-text`, formatting toolbar). Documentation for the clean public rich text is completed here.

**Blocked by:** 02 (Clean public rich-text renderer — Text block walking skeleton)

**Status:** done

- [x] The public Heading block renders through the shared public-only rich-text transform without the `_RichTextEditor_` wrapper and without `.rich-text`, and its heading root contains only phrasing content: no `<p>` and no `<div>`.
- [x] Single-paragraph content renders as plain inline content; multiple paragraphs render as inline content separated by `<br>`; marks, inline links (allow-list behaviour preserved) and highlights survive unchanged.
- [x] Empty Heading content publishes an empty heading root with no wrapper and no placeholder, preserving existing behaviour.
- [x] Server-rendered and hydrated Heading markup are identical, and the public path keeps using the shared rich-text schema normalization with no raw stored-HTML injection path and no new sanitizer dependency.
- [x] Heading stylesheet rules and shared rich-text styles keep the published Heading visually identical (typography, margins, link/highlight styles); the canvas inline editing experience and its existing tests for Heading stay green.
- [x] The canvas guide, the relevant ADR and any rich-text notes record that published Heading and Text markup is clean and public-only while the canvas keeps the editor wrapper for inline editing, retiring the old "wrapper on the published page is the price of inline editing" trade-off; `npm run check:doc-citations` passes.
- [x] Tests render Heading through the public Puck `<Render>` path and assert the exact public DOM (root tag, no wrappers, phrasing-only content with `<br>` between paragraphs, marks/links/highlights, empty content, SSR/hydration agreement); existing heading and rich-text tests are updated only where they pinned the old wrappers.
- [x] A browser probe against the agent database verifies the published Heading has no editor wrapper class, no `.rich-text`, no `<p>` or `<div>`, keeps its visual typography through the canvas and public page, and has zero page errors; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope: changing the stored Heading rich-text schema or migrating content; the `<p>` nodes stay in the document and are flattened only at public render time.
- Out of scope: any editor canvas rich-text changes.
- Keep the public transform shared with Text rather than duplicating schema/normalization logic.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-18 — commit `85178feb`**

Extended the public-only rich-text transform to Heading in `src/puck/fields/rich-text/public-render.tsx`: the shared schema-normalised document has its paragraph inline nodes flattened into one paragraph separated by hard breaks (other block nodes skipped), and `HeadingBlockUi` renders the resulting phrasing HTML on the heading root through `dangerouslySetInnerHTML` when the public transform returns its marker. Published Heading now emits `<h2>Heading</h2>` / `<h2>First<br>Second</h2>` with no `_RichTextEditor_` wrapper, no `.rich-text` and no `<p>`/`<div>`, preserving marks, allow-listed links, highlights and empty-root behaviour; the canvas editor path is unchanged. Removed Puck's static rich-text shell fallback. Updated `docs/puck-canvas.md` and ADR-0041 to record clean public Heading and Text markup while the canvas keeps the wrapper for inline editing. Tests in `heading-block.test.tsx` cover exact public DOM, multiple paragraphs, marks/links/highlights, unsafe links/scripts, empty content, root style variables, levels and SSR/hydration parity; `text-block.test.tsx` updates the old shell assertion.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run check:doc-citations` — 109 docs, 0 broken citations
- `npm run test:run` — 365 files, 3455 tests passed
- `npm run build:agent` — passed
- Browser probe against the agent database:
  - public `/probe/`: `<h2 class="block puck-dim puck-typo puck-block-root puck-rich-text">Probe heading</h2>`, no wrapper class, no `.rich-text`, zero `p`/`div` descendants, no `contenteditable`/placeholder; computed `16px`/`400`/`24px`, Figtree, `0px` margins; zero page errors.
  - builder canvas (`#preview-frame`): keeps the editor wrapper, overlay portal, `.rich-text` and `.ProseMirror`; computed typography `16px`/`400`/`24px`, Figtree, `0px` margins matching the public page; zero page errors.
