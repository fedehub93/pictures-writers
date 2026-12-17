# 03: On hover trigger with canvas hover preview

**What to build:** A selected preset can play either **Always** (default) or **On hover**. Choosing On hover stores `trigger: "hover"` sparsely; switching back removes it; None clears the whole prop. On the published page a hover-triggered preset plays only while the block root is hovered (and on `:focus-visible` for focusable roots) and stops when it leaves. In the canvas the same preset is previewable through the existing temporary `data-puck-state="hover"` marker driven by a session-only animation preview, without writing to the document and without conflicting with the block's existing hover style State.

**Blocked by:** 01 — Animation presets pipeline and the Animations group on the Icon block.

**Status:** ready-for-agent

- [ ] When a preset is selected, the Animations field shows a **When** segmented control with **Always** (default) and **On hover**; with no preset selected it is not shown.
- [ ] Choosing On hover stores `{ preset, trigger: "hover" }`; choosing Always removes the stored `trigger` key; choosing None removes the whole `animation` prop; existing sparse documents without trigger continue to mean Always.
- [ ] The hover class contract is `puck-anim-<preset>` plus `puck-anim-hover`; it suppresses the animation by default and enables the preset's animation on `:hover`, `:focus-visible` and the canvas marker `[data-puck-state="hover"]`, stopping when the pointer/focus/preview leaves, for all eight presets.
- [ ] `prefers-reduced-motion: reduce` disables hover-triggered animations as well as Always ones; existing hover style States/transitions continue to work independently and can coexist with a hover-triggered animation on the same block.
- [ ] The editor hover preview mechanism is extended with an animation preview group/session flag (no change to the stored style tree or Puck data) so the selected block root receives the temporary hover marker.
- [ ] The Animations field shows a preview control when the trigger is On hover; activating it marks the selected block with the temporary hover marker so the animation can be seen in the canvas, and leaving/changing selection/unmounting clears the preview.
- [ ] The canvas and public render both emit the same hover class pair from the same helper; absent/unknown values and unknown triggers still produce no unsafe class, and the Root document configurations remain unaffected.
- [ ] Tests cover the When control and sparse trigger storage, the preview store/attribute lifecycle, stylesheet hover/focus-visible/preview rules and reduced-motion disabling, and an animated hover block rendering identically in canvas and public; existing hover State tests remain green.
- [ ] A browser probe verifies the hover preview control in the canvas, an On hover preset running on the published page only while hovered/focused, and coexistence of a hover style State and hover animation; `docs/puck-canvas.md` is updated with the hover-preview note.
- [ ] `npm run lint`, `npm run typecheck`, the full test suite, `npm run build:agent` and `npm run check:doc-citations` pass; no Prisma schema, API or document migration is introduced.

## Notes

- Ticket 01 already validates the sparse `"hover"` trigger and emits the class pair `puck-anim-<preset> puck-anim-hover` from the shared helper (`getAnimationClassName`), but no stylesheet rule suppresses the loop yet. This ticket owns the CSS suppression and activation rules (`:hover`, `:focus-visible`, `[data-puck-state="hover"]`), the When control and the session preview, so a stored hover preset never plays continuously.
- Hover-triggered motion is decorative: touch devices and keyboard users may not see it, and it conveys no information. Focus-visible support applies to focusable roots.
- Out of scope: entrance/scroll/click triggers, timing/delay/iteration controls, custom CSS/classes, pause controls, multiple animations per block and sub-element targets.
- Close the ticket following the local issue-tracker protocol after verification.
