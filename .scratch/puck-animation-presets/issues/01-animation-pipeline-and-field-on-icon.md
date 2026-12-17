# 01: Animation presets pipeline and the Animations group on the Icon block

**What to build:** The complete always-on animation path on the Icon block: an author selects an Icon, opens the new **Animations** accordion, sees the current value as **None** or a preset with a live preview dot, and opens a dialog grid with **None** plus the eight code-defined loop presets (Bounce, Pulse, Float, Spin, Shake, Wobble, Swing, Heartbeat) each animating a preview dot. Clicking a tile applies it immediately and closes the dialog; None removes it. The Icon's Block root carries the closed-registry class `puck-anim-<preset>` in the canvas and on the published page, and a block without an animation renders exactly as before. This is the walking skeleton for the motion feature and delivers the hero chevron's Bounce.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] `animation?: AnimationValue` is an optional top-level block prop beside `styles`, with a closed registry of the eight presets (`bounce`, `pulse`, `float`, `spin`, `shake`, `wobble`, `swing`, `heartbeat`) and labels; no free-form class name, custom CSS or arbitrary preset is accepted.
- [ ] A pure render helper validates the stored value and returns the preset class (`puck-anim-<preset>`); absent, unknown, malformed or unrecognized values return no animation class and never throw.
- [ ] The shared Puck stylesheet defines prefixed keyframes and preset classes for all eight infinite CSS loops with the fixed timings (Bounce 1s, Pulse 2s, Float 3s ease-in-out, Spin 2s linear, Shake 0.8s, Wobble 1s, Swing 1s, Heartbeat 1.5s); no client JavaScript is added.
- [ ] `prefers-reduced-motion: reduce` disables every preset animation while leaving the block visible in its normal form and layout unchanged; existing hover transitions are untouched.
- [ ] The shared **Animations** custom field renders one accordion after the style groups, closed by default; its summary shows **None** or the selected preset with a small dot animated by the same preset class (base loop, regardless of trigger).
- [ ] The field opens the existing sidebar dialog (desktop dialog, mobile drawer) with a grid of **None** + the eight preset tiles, each with a live preview dot and label; the selected tile is marked for assistive technology; tiles are keyboard accessible.
- [ ] Clicking a preset tile stores `{ preset }` on the block and closes the dialog immediately; selecting another tile replaces the preset; clicking **None** removes the whole `animation` prop; the canvas updates immediately.
- [ ] The Icon block declares the shared field and passes the helper's class to its existing single Block root in both canvas and public render, composing with its current layout, size, spacing, typography and CSS ID classes without adding a wrapper or breaking selection/drag.
- [ ] Documents without `animation` emit no animation class and render byte-identically to today; the stored shape stays sparse and no migration is needed.
- [ ] Tests cover the registry/helper (all eight classes, absent/unknown/malformed values), the stylesheet rules and reduced-motion block using the existing CSS parsing helpers, the field/dialog (accordion order/default, sheet of tiles, apply/clear, accessible selected state, preview dot classes), and Icon canvas/public parity; affected panel-copy and block-field-grammar expectations are updated.
- [ ] A browser probe verifies the dialog previews animate, clicking a tile applies and closes, the canvas shows the loop, and the published page runs it on the Icon root; `npm run lint`, `npm run typecheck`, the full test suite and `npm run build:agent` pass.
- [ ] The decision and vocabulary stay aligned with ADR-0055 and the glossary terms **Animation preset** and **State**; no Prisma schema, API or document migration is introduced.

## Notes

- Out of scope for this ticket: the When control / hover trigger (ticket 03) and every block other than Icon (ticket 02). Preview dots use the base preset class so they always animate in the selector.
- The type shape, registry names and CSS class naming are the ones recorded in the animation spec; keep them so tickets 02 and 03 extend the same helper rather than inventing parallel paths.
- Close the ticket following the local issue-tracker protocol after verification.
