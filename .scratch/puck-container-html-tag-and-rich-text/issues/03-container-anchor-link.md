# 03: Container anchor tag with a whole-block Smart link

**What to build:** When the Container's HTML tag is `a`, the Layout panel reveals a **Link** field using the same Smart link control as the Button (external URL with open-in-new-tab, Page, Post, Product, categories) without a label, because the accessible name comes from the Container's content. The link is stored as a top-level Container prop and resolved by the existing server-side Smart link resolution. With a resolvable link the Container's root is one real `<a>` wrapping all children (badge Heading, Icon and the space between), carrying href/target/rel together with the existing classes, styles, CSS ID, animation and drag/selection behaviour. With no link or an unresolved link it falls back to the native `div` root. Switching the tag away from `a` hides the Link control and stops rendering the link. In the canvas the anchor keeps its markup but cancels navigation so clicking selects the block. This ticket makes the legacy "Cosa dicono i nostri studenti" cue work end to end (anchor Container + Heading styled as badge + Bounce Icon whose inherited colour follows the Container hover).

**Blocked by:** 01 (Container HTML tag choice and semantic root)

**Status:** done

- [x] With the HTML tag set to `a`, the Container panel shows the shared Smart link field without a label; with any other tag the Link control is hidden and the stored link is not rendered.
- [x] The link is a top-level optional Smart link prop on the Container, stored sparsely and resolved through the same recursive Smart link resolution pass used by pages, drafts, regions and layout previews; no second resolution path is introduced.
- [x] When the link resolves to a URL, the Container's root is a single real `<a>` wrapping all slot children with the correct `href`, `target`/`rel` for open-in-new-tab, `prefetch={false}` and the same class/style/id/animation/drag-ref contract as the default root; no extra wrapper element is added.
- [x] When the tag is `a` but the link is missing or unresolved, the Container renders its native `div` root; an unknown/malformed tag or link still falls back safely.
- [x] In the editor canvas the anchored Container keeps anchor markup while click and middle-click navigation are cancelled through the shared inert-anchor behaviour so clicking selects the block; the published page, interactive preview and Draft preview keep links live.
- [x] The Heading badge's own Decoration Hover state changes its background and an Icon that authors no colour inherits the Container's Typography base/Hover colour, so the legacy hover works with existing States only and no new state is added; the known accepted difference (hovering only the icon keeps the badge background unchanged) is documented.
- [x] Tests cover conditional Link field visibility, sparse storage, resolved anchor rendering (href/target/rel, classes, CSS ID, animation, drag ref), missing/unresolved fallback to `div`, tag switch hiding the link, Smart link resolution of the Container prop, and canvas/public anchor inertness; existing Button/Image link behaviour is untouched.
- [x] A browser probe against the agent database verifies a Container with tag `a` and an anchor/external link: one anchor wraps Heading and Icon, clicking the badge, the icon and the gap follows or activates the same target in the published page (canvas click selects), CSS ID is on the anchor, and hover colours behave as described; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.

## Notes

- Out of scope for this ticket: the editor nested-link warning for linked descendants (ticket 05); only the no-warning clean composition is covered here.
- Out of scope: HTML tag on other blocks or document roots, unifying Button/Image links, runtime degradation of nested links, and an ancestor/group-hover state.
- Reuse the root-tag/rendering work from ticket 01 and the existing Smart link anchor component rather than creating a parallel link renderer.
- Update the canvas guide if new canvas-anchor behaviour needs documenting; the **HTML tag** glossary entry already describes this model.
- Close the ticket following the local issue-tracker protocol after verification.

## Comments

**2026-12-18 — commit `a73a84bf`**

Added the Container's top-level optional Smart link prop and label-less shared Smart link field. `resolveFields` offers the Link field only while the stored Layout HTML tag is `a`. `renderContainerBlock` passes the link to the shared `SlotSurface`, which reuses `InlineSmartLink` as the slot's `as` element when the tag is `a` and the link resolves to an href: the slot root becomes one real anchor carrying the resolved href/target/rel, `prefetch={false}` (the ADR-0028 per-link opt-in documented there), classes, style variables, CSS ID, animation and drag/selection ref with no wrapper. Missing, unresolved or malformed links, unknown tags, and tags switched away from `a` keep the native `div` root. `InlineSmartLink` now forwards a slot ref and extra slot attributes to its anchor. Tests cover panel field visibility and label-less storage, anchor/fallback/tag-switch rendering, editor/public parity, recursive resolution of the Container prop, draft preview, canvas click selection with inert anchor behaviour and published live links, and the legacy badge/icon hover composition. `docs/puck-canvas.md` records the anchored Container as an InlineSmartLink anchor and the accepted per-element hover difference; ADR-0028 notes the SmartLink prefetch exception.

Verification:
- `npm run lint` — passed
- `npm run typecheck` — passed
- `npm run check:doc-citations` — 109 docs, 0 broken citations
- `npm run test:run` — 365 files, 3446 tests passed
- `npm run build:agent` — passed
- Browser probe against the agent database (`/probe/` public and the builder canvas, then `npm run agent:seed`): public rendered one `<a id="probe-cue" href="#testimonianze">` wrapping the `<h2>` badge and `<svg>` icon; clicking badge, icon and the gap each set `location.hash` to `#testimonianze`. Hovering the badge changed its background `rgb(0, 128, 0)` → `rgb(128, 0, 128)` and the anchor/icon colour `rgb(0, 0, 255)` → `rgb(255, 0, 255)`; hovering only the icon or gap changed the inherited icon colour to `rgb(255, 0, 255)` while the badge stayed `rgb(0, 128, 0)`; moving away restored the resting colours; bounce ran throughout. In the canvas the anchor kept `href="#testimonianze"`, `id="probe-cue"` and `data-puck-dropzone`; clicking the badge selected the Heading, clicking the icon selected the Icon, and clicking the gap selected the Container (`_DropZone--isAreaSelected`) without changing the frame or top hash; the Container panel showed the label-less Link field (`Link type`/`URL`/`Opening`/`Open in new tab`, no `Label`) and Layout showed HTML tag `a` with CSS ID `probe-cue`. Zero page errors.
