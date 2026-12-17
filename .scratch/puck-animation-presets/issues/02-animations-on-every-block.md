# 02: Animations on every Puck block, document roots excluded

**What to build:** Every Puck block — the page blocks and the site-region blocks — gains the shared **Animations** accordion and applies its `puck-anim-<preset>` class to its existing single Block root in the canvas and on the published page. Page, header and footer document roots do not expose or read animation. Existing documents without `animation` remain unchanged, and an animated block composes the class with its current root classes, CSS ID and link/inert behaviour without adding wrappers or breaking selection, drag or text editing.

**Blocked by:** 01 — Animation presets pipeline and the Animations group on the Icon block.

**Status:** ready-for-agent

- [ ] Every page block (Container, Separator, Icon, Image, Form, Heading, Text, Button, LatestPosts, Reviews) and every site-region block (Brand, LinkList, Copyright, TopBar, SearchBar, NavbarBlock) declares the shared `animation` prop and the Animations custom field after its style groups.
- [ ] Each block passes the helper's valid class names to its existing single Block root (including the Container slot surface, TopBar root, Button anchor, Image anchor/div and the region block roots) in both editor canvas and public render; no extra wrapper element is introduced.
- [ ] The document Root configurations (page editor, header root, footer root) do not declare the Animations field and do not read a stored root animation.
- [ ] Documents without `animation` render exactly as before; unknown or malformed stored values emit no animation class; the stored prop stays sparse and no data migration is needed.
- [ ] An animated block still selects, drags, accepts text editing where applicable and keeps its canvas inert links/anchors, layout, decoration, Variant, CSS ID and existing hover State behaviour.
- [ ] A shared parity test iterates every registered block and verifies the animation class is on the same single root in editor and public output when present, absent when the prop is absent, and never creates a wrapper; existing root/inline tests are extended for an animated case.
- [ ] The block-field-grammar test accepts the new custom field on every block; panel-copy expectations cover the Animations accordion; existing style, state and render tests remain green.
- [ ] `docs/puck-canvas.md` records that animation presets emit their class on the Block root in canvas and page (and that hover-triggered preview details arrive with ticket 03).
- [ ] A browser probe verifies an animated page block and an animated site-region block in the canvas and on the published page; `npm run lint`, `npm run typecheck`, the full test suite, `npm run build:agent` and `npm run check:doc-citations` pass.
- [ ] The decision remains aligned with ADR-0055 and the glossary; no Prisma schema, API, runtime JavaScript or document migration is introduced.

## Notes

- This is the mechanical wide expansion over the block configs/types/renders; keep the field and helper from ticket 01 as the single source of truth. If the batch is too large for one pass, the two natural batches are page blocks and region blocks, but both depend only on ticket 01.
- Out of scope: the When / On hover trigger and animation preview group (ticket 03), timing controls, custom CSS, and multiple effects per block.
- Close the ticket following the local issue-tracker protocol after verification.
