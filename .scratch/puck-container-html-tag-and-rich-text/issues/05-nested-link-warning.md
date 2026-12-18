# 05: Editor warning for nested links inside an anchored Container

**What to build:** When a Container whose HTML tag is `a` has a link and contains a descendant that renders its own anchor (for example a Button with a link, an Image with an href, a card or list link, or a detectable rich-text inline link), the editor surfaces a non-blocking warning in the properties panel explaining that a link inside a linked Container is a nested link. The warning is editor-only: it never blocks editing, never changes what the published page renders, and adds no attributes, classes or text to public output. No runtime degradation of descendant links is introduced.

**Blocked by:** 03 (Container anchor tag with a whole-block Smart link)

**Status:** ready-for-agent

- [ ] In the editor, a Container with tag `a` and a resolvable link whose subtree contains a descendant that renders an anchor shows a clear, non-blocking warning in the properties panel; a linked Container without linked descendants shows no warning.
- [ ] The warning is shown editor-only: the published page contains no warning markup, attributes, classes or copy, and the rendered anchor tree is byte-identical to the same composition without the warning state.
- [ ] Editing is not blocked: the author can save, continue editing and publish, and the published markup is whatever the authored composition renders (nested anchors are not converted to spans or non-links at runtime).
- [ ] Descendant detection covers the block types that render anchors (Button with a link, Image with an href, link lists/Copyright/Navbar cards, collection card links, and rich-text inline links where the document tree exposes them) without flagging unrelated blocks.
- [ ] Tests cover the warning appearing for a linked anchored Container with a linked descendant, not appearing for a clean composition or an unlinked/missing-link Container, and the absence of any warning bytes in the published render; existing panel copy and editor-config tests stay green.
- [ ] A browser probe against the agent database verifies the warning appears in the canvas panel for a linked Container containing a linked Button, does not block selection/saving/publishing, disappears when the inner link is removed or the tag changes, and the published page has no warning bytes; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope: blocking the composition in the editor, runtime degradation of nested anchors, and HTML validation outside the editor warning.
- Keep the warning implementation local to the editor surfaces; do not add editor-only imports to public render paths.
- Close the ticket following the local issue-tracker protocol after verification.
