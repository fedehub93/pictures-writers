# 05: Editor warning for nested links inside an anchored Container

**What to build:** When a Container whose HTML tag is `a` has a link and contains a descendant that renders its own anchor (for example a Button with a link, an Image with an href, a card or list link, or a detectable rich-text inline link), the editor surfaces a non-blocking warning in the properties panel explaining that a link inside a linked Container is a nested link. The warning is editor-only: it never blocks editing, never changes what the published page renders, and adds no attributes, classes or text to public output. No runtime degradation of descendant links is introduced.

**Blocked by:** 03 (Container anchor tag with a whole-block Smart link)

**Status:** done

- [x] In the editor, a Container with tag `a` and a resolvable link whose subtree contains a descendant that renders an anchor shows a clear, non-blocking warning in the properties panel; a linked Container without linked descendants shows no warning.
- [x] The warning is shown editor-only: the published page contains no warning markup, attributes, classes or copy, and the rendered anchor tree is byte-identical to the same composition without the warning state.
- [x] Editing is not blocked: the author can save, continue editing and publish, and the published markup is whatever the authored composition renders (nested anchors are not converted to spans or non-links at runtime).
- [x] Descendant detection covers the block types that render anchors (Button with a link, Image with an href, link lists/Copyright/Navbar cards, collection card links, and rich-text inline links where the document tree exposes them) without flagging unrelated blocks.
- [x] Tests cover the warning appearing for a linked anchored Container with a linked descendant, not appearing for a clean composition or an unlinked/missing-link Container, and the absence of any warning bytes in the published render; existing panel copy and editor-config tests stay green.
- [x] A browser probe against the agent database verifies the warning appears in the canvas panel for a linked Container containing a linked Button, does not block selection/saving/publishing, disappears when the inner link is removed or the tag changes, and the published page has no warning bytes; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope: blocking the composition in the editor, runtime degradation of nested anchors, and HTML validation outside the editor warning.
- Keep the warning implementation local to the editor surfaces; do not add editor-only imports to public render paths.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-18 — commit `495cf3bc`**

Added the editor-only nested-link warning for an anchored Container whose list contains a descendant that renders an anchor. `src/puck/editor/nested-links.ts` walks the Container's slot subtree value-based (so nested slots such as another Container or Top bar are covered) and recognizes Button links, Image hrefs, Link list and Copyright links, Navbar link/card/CTA/column entries, LatestPosts collection cards, safe rich-text inline links in Heading/Text and anchored nested Containers; it treats both external URLs and non-empty entity Smart links as resolvable targets, while empty or malformed links are ignored. `src/puck/editor/nested-link-warning.tsx` is a client-only custom field rendering the non-blocking alert. `ContainerBlock.resolveFields` returns that field only for tag `a` with a resolvable link and a detected descendant anchor, so the warning disappears when the tag, Container link or inner link changes. The shared render path is untouched: no warning bytes reach the published page and nested anchors stay as authored. `docs/puck-canvas.md` documents the warning. Tests in `container-nested-link-warning.test.tsx` cover the panel markup, clean/unlinked/non-anchor cases, the detection matrix (including entity Smart links and unsafe rich-text links), editor/public byte-identical rendering with the warning active, and published output with no warning bytes.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run check:doc-citations` — 109 docs, 0 broken citations
- `npm run test:run` — 366 files, 3493 tests passed
- `npm run build:agent` — passed
- Browser probe against the agent database: selecting the anchored Container in the canvas panel showed the `role="alert"` warning "Nested link" with the nested-link message and the Link field; Save reported success and Publish made `/probe/` serve the nested composition with 4 anchors, `nested: true`, no warning copy/attribute/role and the linked Button intact; changing the HTML tag to `section` removed the warning and rendered the `SECTION` root, changing it back to `a` restored the warning; clearing the Button URL turned the Button into a `SPAN` and selecting the Container left no warning; zero page errors.
