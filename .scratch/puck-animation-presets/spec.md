---
Status: ready-for-agent
Type: spec
---

# Puck Animations: code-defined motion presets on the Block root

## Problem Statement

The legacy Home's hero ends with a link to the reviews whose chevron gently
bounces forever. When the Home is rebuilt in Puck, that cue is lost: no block
can carry motion. Blocks only have style groups whose hover states transition
colour, border and typography; there is no way to give a button, an icon, an
image or a container a simple attention animation, and no way to write one
without touching the codebase.

Arbitrary custom CSS or author-assigned classes would solve it on paper but are
deliberately outside this editor's model (ADR-0045, ADR-0054, editable-home):
documents must stay portable, the canvas iframe must render the same markup as
the published page (ADR-0040), and the stylesheet stays the owner of the look.
A full interaction engine (Elementor 4.0 Pro Interactions' scroll/click triggers
and custom effects, Webflow's interactions) is the long-term direction but
needs a client runtime and preview model that does not exist here yet.

Authors need a quick, safe way to pick a named motion from a curated set and
optionally trigger it on hover, without writing CSS, without adding JavaScript
to the page and without changing how stored documents without motion render.

## Solution

Every page block gets a shared **Animations** accordion in its properties panel.
It shows the current animation with a live preview dot and opens a dialog with a
grid of live preview tiles: eight code-defined CSS loops — Bounce, Pulse, Float,
Spin, Shake, Wobble, Swing, Heartbeat — plus **None**. Clicking a tile applies
it immediately and closes the dialog; the canvas updates at once.

Choosing a preset reveals a **When** control: **Always** (default) or **On
hover**. Always runs the loop continuously; On hover plays it only while the
root is hovered or focused, with a temporary preview in the canvas. The stored
shape is a single optional `animation` prop beside `styles`:
`{ preset?, trigger? }`, with `trigger` stored only when it is `hover`. The
render puts a closed-registry class (`puck-anim-<preset>`, plus `puck-anim-hover`
for the hover trigger) on the Block root, in the canvas and on the published
page. All motion is CSS-only, shares the same keyframes between the properties
panel preview, the canvas and the public page, respects the existing
`prefers-reduced-motion` behaviour, and never emits anything for an absent or
unknown value.

This is ADR-0055. The shape leaves room for future triggers (on-load, on-view,
on-click) and future presets without breaking saved documents.

## User Stories

1. As a backoffice editor, I want a shared **Animations** accordion on every
   block's properties panel, so that I find motion where I edit the block's
   style and content.
2. As a backoffice editor, I want the Animations group closed by default like
   the style groups, so that the panel is not noisy when I am not animating.
3. As a backoffice editor, I want the group to show the current preset and a
   small live preview dot, so that I can tell at a glance what the block does
   without opening the selector.
4. As a backoffice editor, I want a selector dialog with a grid of animation
   tiles, each animating a preview dot with its own preset, so that I can choose
   by seeing the motion rather than reading a name.
5. As a backoffice editor, I want the preview dots to reuse the same CSS classes
   as the blocks, so that the preview can never drift from the real effect.
6. As a backoffice editor, I want a **None** tile that removes the animation, so
   that clearing motion is as easy as choosing it.
7. As a backoffice editor, I want clicking a tile to apply the animation and
   close the dialog immediately, so that the choice is one click and the canvas
   reflects it right away.
8. As a backoffice editor, I want selecting another tile to replace the previous
   preset, so that a block carries exactly one animation at a time.
9. As a backoffice editor, I want the selector and its tiles to be keyboard
   accessible with clear names and selected states, so that I can operate them
   without a mouse.
10. As a backoffice editor, I want the selector to use the existing sidebar
    dialog (dialog on desktop, drawer on mobile), so that it works on small
    screens like the other block dialogs.
11. As a backoffice editor, I want the eight first-version presets — Bounce,
    Pulse, Float, Spin, Shake, Wobble, Swing, Heartbeat — with fixed timings,
    so that choosing one is quick and cannot produce an unreadable speed.
12. As a backoffice editor, I want Bounce to reproduce the legacy hero chevron's
    one-second infinite bounce, so that the Home's existing cue can be rebuilt
    without custom code.
13. As a backoffice editor, I want the Animations group on every block,
    including the site-region blocks, so that any layout, text, action, media
    or dynamic block can carry motion.
14. As a backoffice editor, I want the document Root (page root, header root,
    footer root) not to expose Animations, so that the whole document is not
    animated accidentally.
15. As a backoffice editor, I want a preset to be applied to the block's root
    element, so that animating a Container moves its whole contents and
    animating a Button moves its label and icon together.
16. As a backoffice editor, I want a block without an animation to emit no
    animation class and render exactly as today, so that existing documents do
    not change or need migration.
17. As a backoffice editor, I want an unknown or malformed stored preset or
    trigger to be ignored without breaking the block, so that hand-edited or
    future documents stay safe.
18. As a backoffice editor, I want a **When** control with **Always** and **On
    hover** after a preset is selected, so that I can choose whether motion is
    continuous or pointer-triggered.
19. As a backoffice editor, I want **Always** to be the default and not stored
    explicitly, so that documents stay sparse and simple picks store one value.
20. As a backoffice editor, I want switching back from On hover to Always to
    remove the stored trigger, so that the document never carries a redundant
    value.
21. As a visitor, I want an Always preset to play on page load for as long as
    the block is visible, so that attention cues like the hero chevron work
    without any JavaScript.
22. As a visitor, I want an On hover preset to play only while the pointer is
    over the block (or the block is keyboard-focused), and stop when it leaves,
    so that hover feedback feels alive without running constantly.
23. As a backoffice editor, I want an On hover preset to be previewable in the
    canvas through the existing temporary hover-preview mechanism, so that I do
    not have to publish to check it.
24. As a backoffice editor, I want the hover preview to be session-only and
    never written to the document, so that previewing leaves the page unchanged.
25. As a backoffice editor, I want an On hover preset and the block's existing
    hover style State to coexist, so that a Button can both change colour and
    pulse on hover.
26. As a visitor who prefers reduced motion, I want every animation preset to be
    disabled, with the block remaining visible in its normal form, so that
    motion does not affect me.
27. As a visitor, I want the editor canvas and the published page to emit the
    same animation classes and markup, so that what I approve in the editor is
    what ships.
28. As a visitor, I want animations to be CSS-only with no client JavaScript
    runtime added to public pages, so that page performance and bundle size are
    unaffected.
29. As a backoffice editor, I want animation classes to compose with every
    block's existing style, layout, Variant, CSS ID and link classes, so that
    adding motion does not remove or override the block's appearance.
30. As a backoffice editor, I want selecting a block, dragging it or entering
    text editing mode to keep working on an animated block, so that motion does
    not interfere with editing.
31. As a backoffice editor, I want the legacy hero composition to be reachable
    as a Button linking to the reviews' CSS ID plus an Icon block with the
    Bounce preset, so that the chevron bounces while the badge links to the
    reviews section.
32. As a backoffice editor, I want custom CSS and author-assigned classes to
    remain unavailable, so that the editor's design system and canvas parity
    stay intact.
33. As a maintainer, I want the preset list and names to live in one closed
    registry shared by the field UI, the preview dots and the render helper, so
    that adding or renaming a preset cannot leave pieces out of sync.
34. As a maintainer, I want the stylesheet to own the keyframes and fixed
    timings for every preset, with prefixed keyframe names, so that no global
    CSS collision is introduced.
35. As a maintainer, I want a pure helper that turns the animation value into
    root class names, so that every block's canvas and public render paths
    obtain identical output.
36. As a maintainer, I want the temporary hover preview mechanism to support an
    animation preview group without changing the stored style tree, so that
    preview reuses the existing gate.
37. As a maintainer, I want every block config to declare the shared custom
    field and every block root to carry the returned class names, covered by a
    parity test, so that no block is silently left out.
38. As a maintainer, I want the existing hover transitions, states and reduced
    motion handling to remain untouched, so that the new motion layer adds no
    regressions.
39. As a quality owner, I want CSS-rule tests for all preset classes, hover
    rules and reduced-motion disabling, so that the motion contract cannot be
    broken by a stylesheet edit.
40. As a quality owner, I want field tests for selecting, clearing, sparse
    trigger storage and preview, plus a browser check of the dialog and a
    published page, so that the interactive surface is verified at both seams.
41. As a maintainer, I want the existing ADR-0055 and glossary terms to be the
    recorded decision, with canvas documentation updated when the behaviour
    lands, so that the next reader knows States and Triggers are different axes.

## Implementation Decisions

### Data shape and registry

```ts
type AnimationPreset =
  | "bounce" | "pulse" | "float" | "spin"
  | "shake" | "wobble" | "swing" | "heartbeat";

type AnimationTrigger = "always" | "hover";

type AnimationValue = {
  preset?: AnimationPreset;
  /** Stored only when hover; omitted means "always". */
  trigger?: "hover";
};
```

- `animation` is an optional top-level prop on every block, beside `styles`; it
  is not part of `PuckStyles`/`StyleBase`/`StyleState`. It is non-responsive,
  holds one preset per root, and targets the Block root. The document roots do
  not declare the field.
- Presets are a closed, code-defined registry: id, label and class mapping
  `puck-anim-<preset>`. No free-form class name or custom CSS exists. The
  render helper takes the stored value, validates it against the registry and
  returns the preset class plus `puck-anim-hover` when the trigger is `hover`;
  absent or invalid values return no classes.
- `trigger` is sparse: it is omitted for Always and stored only as `"hover"`.
  Selecting **None** or clearing the field removes the whole `animation` prop.
- Adding new presets, new trigger values (such as `on-load`, `on-view`,
  `on-click`) or future optional timing fields is additive; documents saved
  without them keep rendering unchanged. Multiple effects on one root, timelines
  and sub-element targets are not part of this shape.

### Stylesheet and motion contract

- All keyframes and preset rules live in the shared Puck stylesheet already
  loaded in both the admin editor and the public site, with `puck-` prefixed
  keyframe names and the existing class naming conventions.
- Each preset is an infinite CSS loop with fixed timing: Bounce 1s, Pulse 2s,
  Float 3s ease-in-out, Spin 2s linear, Shake 0.8s, Wobble 1s, Swing 1s,
  Heartbeat 1.5s. The exact easing/delay defaults live in the stylesheet with
  the keyframes.
- An Always preset applies its animation directly on the root class. A Hover
  preset (`puck-anim-<preset> puck-anim-hover`) suppresses the animation by
  default and enables it on `:hover`, `:focus-visible` for focusable roots, and
  the existing temporary `data-puck-state="hover"` canvas marker. The canvas
  marker is written by the editor gate, never stored in Puck data.
- `prefers-reduced-motion: reduce` disables all preset animations in addition to
  the existing transition rule; blocks stay visible and layout is unchanged.
- Animations must not introduce layout shift by themselves (only transform /
  opacity style keyframes are preferred where a preset allows it) and must not
  rely on JavaScript.

### Authoring field and dialog

- A shared custom field renders one accordion labelled **Animations**, placed
  after the block's style groups, closed by default. Its summary shows either
  **None** or the current preset name with a small dot animated by the same
  preset class (always-loop preview, regardless of the stored trigger).
- Opening the field's selector uses the existing sidebar dialog with a grid of
  tiles: **None** plus the eight presets, each with a live preview dot and its
  label. Selected tile is marked for assistive technology. Clicking a tile
  applies it and closes immediately. The dialog has a title/description and
  works in the desktop dialog and mobile drawer.
- When a preset is selected, the field shows a **When** segmented control:
  **Always** | **On hover**. Switching to On hover stores `trigger: "hover"`;
  switching back removes it. A temporary preview control for hover presets uses
  the existing hover-preview gate/store (extended with an animation preview
  group) so the selected block's root receives the temporary hover marker while
  previewing; it is session state only.
- Copy follows the panel's sentence-case convention; panel-copy expectations
  and the block-field-grammar test are updated for the new custom field.

### Wiring across blocks

- Every Puck block (page blocks and site-region blocks) gains `animation?:
  AnimationValue` in its props, declares the shared custom field in its config
  in addition to `styles`, and passes the helper's class names to its existing
  Block root alongside the current classes (`inline: true`, `dragRef`, CSS ID,
  layout, decoration, Variant, etc.). The block root stays a single element.
- Root configurations (page editor root, header root, footer root) do not get
  the field and do not read stored root animation.
- The public render config and editor config share the same field/render
  helpers; no defaultProps are introduced. Existing documents with no animation
  emit the exact same markup as before.
- The canvas hover preview gate/store is extended with an animation preview
  group or equivalent session flag so hover-triggered presets preview through
  the same `data-puck-state="hover"` attribute without changing saved styles.

## Testing Decisions

A good test asserts externally observable behaviour — the classes emitted on a
block root, the presence and timing of CSS rules, the props written when a tile
or When option is chosen, the temporary canvas preview marker, or parity between
canvas and public output — not private React state or hook call order.

### Style helper and registry

- Unit tests for the render helper and registry: all eight preset ids are in the
  closed set with labels; each maps to the expected `puck-anim-<preset>` class;
  `{ preset }` returns the base class only; `{ preset, trigger: "hover" }` adds
  `puck-anim-hover`; missing/unknown presets, unknown triggers and malformed
  values return no classes; every block passes the helper's classes through in
  both rendering paths.
- CSS tests using the existing stylesheet parsing helpers (`readPuckBaseRules`,
  `parseRules`, `declarations`, `authoredDeclarations`): every preset class
  references a defined `puck-*` keyframe with an infinite animation and the
  stated fixed timing; hover rules only target `:hover`, `:focus-visible` and
  `[data-puck-state="hover"]`; the reduced-motion block disables all animation
  classes; no unprefixed keyframe names are introduced.

### Field and dialog seam

- Happy-dom field tests in the style of the existing field/dialog tests
  (`style-base-fields.test.tsx`, `style-group-accordions.test.tsx`,
  `links-dialog.test.tsx`, `panel-copy.test.tsx`): the Animations accordion is
  last, closed by default, summary shows None or the preset with a live dot;
  opening shows None + eight tiles with preview dots carrying the class; clicking
  a tile calls `onChange` with `{ preset }` (or `{ preset, trigger: "hover" }`
  when already hover), closes, and re-renders; clicking None removes the prop;
  When control only appears with a preset; switching When writes/removes
  `trigger` sparsely; hover preview toggle drives the session preview store and
  the selected block root receives `data-puck-state="hover"`; disabled under
  reduced motion follows the stylesheet contract.
- Existing `block-field-grammar.test.ts` confirms the field type is accepted for
  every block.

### Render parity and canvas seam

- Block render tests and the existing render-pipeline parity suite: for every
  registered block, a document with `animation` renders the class on the single
  Block root identically in editor and public output; a document without it
  renders byte-identical markup to today; root configs do not expose/read the
  field; the class sits on the same element as `puck-block-root`, `id` and
  existing layout/decoration classes (including the Container slot surface and
  Button anchor).
- `inline-roots.test.tsx`/related root tests are extended with an animated
  block case so the animation class never creates a wrapper element; the
  existing hover-state preview tests confirm the `data-puck-state="hover"` gate
  still works with the added preview group.

### Browser probe

- Browser probe verifies the properties panel dialog previews animate, clicking
  a tile applies and closes, the canvas shows the loop, the hover preview toggle
  previews an On hover preset, the published page runs the loop on the Block
  root, and hover/focus triggers it only while active. Reduced-motion disabling
  can be checked by emulation.

### Verification before landing

Run the project's standard checks: lint, typecheck, the full test suite, the
production build against the agent database, and `check:doc-citations` when
documentation or paths change. Update `docs/puck-canvas.md` with the animation
class/root and hover-preview notes. The decision is already recorded in
`docs/adr/0055-animation-presets-on-the-block-root.md` and `GLOSSARY.md`.

## Out of Scope

- Custom CSS, author-assigned class names, user-authored keyframes or arbitrary
  selectors.
- Timing, duration, delay, iteration or easing controls in the UI; fixed preset
  timings only.
- Entrance/page-load animations, scroll-into-view, while-scrolling, on-click or
  any trigger other than Always and On hover; their runtime/IntersectionObserver
  engine.
- Multiple animations on one block, timelines, sequencing, stagger of children,
  or animating a sub-element of a block (the Icon block is used for a single
  animated element).
- Pause/stop/hide controls for continuous motion (WCAG 2.2.2 risk is accepted
  for decorative loops; reduced-motion is respected).
- Animating document roots (page/header/footer root) or the editor chrome.
- Server/API/schema changes, migrations, or changes to the legacy Home's
  `home.css` bounce; the legacy Home is rebuilt with Puck blocks using these
  presets.
- Changes to hover transition states, Variant classes, or the existing style
  tree.

## Further Notes

- The legacy hero's animation is a Tailwind `animate-bounce` on the
  `ChevronDownCircle` icon inside an anchor to `#testimonianze`; the published
  page's smooth scroll comes from the global `scroll-behavior: smooth`, not from
  the animation. The Puck composition is a Container with a Button (Smart link to
  the reviews CSS ID) and an Icon block with Bounce; the icon is decorative and
  may remain outside the clickable anchor.
- `State` and `Trigger` are different axes: `styles.states.hover` overrides
  values and transitions them (`transitionDuration`); `animation.trigger` decides
  when a motion preset plays. A block may carry both, and both are previewed in
  the canvas through the same temporary hover marker, but neither is stored as
  the other.
- Preview dots in the field/dialog use the base preset class (without
  `puck-anim-hover`) so they animate while the selector is open; in the editor
  they are decorative and `aria-hidden`.
- The hover trigger is decorative: touch devices and keyboard users may not see
  it, and it conveys no information; focus-visible support helps keyboard
  discoverability on focusable roots.
