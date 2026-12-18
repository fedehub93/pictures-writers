# 03: Container anchor tag with a whole-block Smart link

**What to build:** When the Container's HTML tag is `a`, the Layout panel reveals a **Link** field using the same Smart link control as the Button (external URL with open-in-new-tab, Page, Post, Product, categories) without a label, because the accessible name comes from the Container's content. The link is stored as a top-level Container prop and resolved by the existing server-side Smart link resolution. With a resolvable link the Container's root is one real `<a>` wrapping all children (badge Heading, Icon and the space between), carrying href/target/rel together with the existing classes, styles, CSS ID, animation and drag/selection behaviour. With no link or an unresolved link it falls back to the native `div` root. Switching the tag away from `a` hides the Link control and stops rendering the link. In the canvas the anchor keeps its markup but cancels navigation so clicking selects the block. This ticket makes the legacy "Cosa dicono i nostri studenti" cue work end to end (anchor Container + Heading styled as badge + Bounce Icon whose inherited colour follows the Container hover).

**Blocked by:** 01 (Container HTML tag choice and semantic root)

**Status:** ready-for-agent

- [ ] With the HTML tag set to `a`, the Container panel shows the shared Smart link field without a label; with any other tag the Link control is hidden and the stored link is not rendered.
- [ ] The link is a top-level optional Smart link prop on the Container, stored sparsely and resolved through the same recursive Smart link resolution pass used by pages, drafts, regions and layout previews; no second resolution path is introduced.
- [ ] When the link resolves to a URL, the Container's root is a single real `<a>` wrapping all slot children with the correct `href`, `target`/`rel` for open-in-new-tab, `prefetch={false}` and the same class/style/id/animation/drag-ref contract as the default root; no extra wrapper element is added.
- [ ] When the tag is `a` but the link is missing or unresolved, the Container renders its native `div` root; an unknown/malformed tag or link still falls back safely.
- [ ] In the editor canvas the anchored Container keeps anchor markup while click and middle-click navigation are cancelled through the shared inert-anchor behaviour so clicking selects the block; the published page, interactive preview and Draft preview keep links live.
- [ ] The Heading badge's own Decoration Hover state changes its background and an Icon that authors no colour inherits the Container's Typography base/Hover colour, so the legacy hover works with existing States only and no new state is added; the known accepted difference (hovering only the icon keeps the badge background unchanged) is documented.
- [ ] Tests cover conditional Link field visibility, sparse storage, resolved anchor rendering (href/target/rel, classes, CSS ID, animation, drag ref), missing/unresolved fallback to `div`, tag switch hiding the link, Smart link resolution of the Container prop, and canvas/public anchor inertness; existing Button/Image link behaviour is untouched.
- [ ] A browser probe against the agent database verifies a Container with tag `a` and an anchor/external link: one anchor wraps Heading and Icon, clicking the badge, the icon and the gap follows or activates the same target in the published page (canvas click selects), CSS ID is on the anchor, and hover colours behave as described; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope for this ticket: the editor nested-link warning for linked descendants (ticket 05); only the no-warning clean composition is covered here.
- Out of scope: HTML tag on other blocks or document roots, unifying Button/Image links, runtime degradation of nested links, and an ancestor/group-hover state.
- Reuse the root-tag/rendering work from ticket 01 and the existing Smart link anchor component rather than creating a parallel link renderer.
- Update the canvas guide if new canvas-anchor behaviour needs documenting; the **HTML tag** glossary entry already describes this model.
- Close the ticket following the local issue-tracker protocol after verification.
