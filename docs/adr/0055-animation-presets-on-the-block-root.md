# 0055 — Animation presets are code-defined loops on the Block root

**Status**: accepted

**Date**: 2026-12-17

**Refines**: [0045](./0045-block-starting-look-is-a-class-of-style-variables.md) — a preset name is data like a Variant, and the class carries the motion — and [0054](./0054-puck-visual-states-in-a-state-first-style-tree.md) — hover States stay about appearance; a hover-triggered preset reuses the same canvas preview signal.

**Related**: [0040](./0040-one-element-tree-in-canvas-and-page.md) (one element tree), [0039](./0039-one-breakpoint-ladder.md) (canvas iframe), [0052](./0052-home-is-a-page-referenced-by-settings.md) (the legacy Home is being rebuilt in Puck).

## Context

The legacy Home's hero links to the reviews with an infinite CSS `animate-bounce` on
a chevron icon. The Puck blocks had no motion field: only hover states that
transition colour, border and typography. Rebuilding the Home in Puck therefore
lost the attention cue, and authors had no way to add motion without code.

Elementor 4.0 exposes Pro Interactions with page-load, scroll, click and hover
triggers plus a custom effect, together with custom CSS and classes; Webflow has
its own interactions engine and class system. Those are broad authoring surfaces
with a runtime, while this editor deliberately keeps documents portable, the
canvas markup equal to the published markup (ADR-0040) and arbitrary CSS/classes
out of scope.

## Decision

- Every page block gets an optional `animation` prop beside `styles`:
  `{ preset?: AnimationPreset; trigger?: "always" | "hover" }`. It is not part of
  the state-first style tree, is not responsive, holds one preset per block and
  targets the Block root; the document Root does not expose it. `trigger` is
  stored only when it is not `always`.
- **States and Triggers are different axes.** `styles.base` and
  `styles.states.hover` describe what the block looks like (values, responsive
  ladder, hover transition duration); `animation.preset` describes motion and
  `animation.trigger` says when it plays. They compose: a Button may change
  colour through its hover State and pulse through a hover-triggered preset at
  the same time. A State is never written as a trigger, and a trigger is never
  stored inside `styles`.
- Presets are a closed, code-defined registry of **always-on CSS loops** with
  fixed timings: Bounce, Pulse, Float, Spin, Shake, Wobble, Swing, Heartbeat.
  Each maps to an internal class (`puck-anim-<preset>`) and CSS keyframes in
  `puck-base.css`; an unknown or malformed stored value renders no animation. No
  timing, delay or iteration controls and no entrance, scroll or click triggers
  in this version.
- A `hover` trigger runs the preset only while the root is hovered (and
  `:focus-visible` for focusable roots); on the canvas the existing
  `data-puck-state="hover"` preview drives it. All presets are disabled under
  `prefers-reduced-motion: reduce`, like the hover transitions.
- The authoring surface is one shared **Animations** accordion on every page
  block: the field shows the current preset with a live dot and opens a
  `SidebarDialog` grid of live preview tiles (the same CSS class animates the
  preview dot), where a click applies and closes and a "None" tile removes it.
- The shape leaves room to add triggers (for example `on-load`, `on-view`,
  `on-click`) and presets without breaking saved documents; triggers that need a
  runtime, multiple effects on one root, timelines or animating a sub-element are
  separate extensions.

## Considered options

- **Custom CSS and author-assigned classes.** Rejected: ungoverned styles, no
  canvas/public parity guarantee, and contrary to the existing decision to keep
  arbitrary CSS out of block authoring.
- **Store animation inside `styles`.** Rejected: that tree is the responsive,
  state-first visual model; animation is non-responsive behaviour with its own
  trigger and would distort the style migrations and types.
- **A full interaction engine now.** Deferred: scroll and click triggers need a
  client runtime and preview state before they are safe to author; the current
  need is a CSS-only loop with an optional hover trigger.
- **A flat preset string or an array of animations.** Rejected: a string would
  split `trigger` into a second prop that can drift, and multiple effects on one
  root conflict unless deliberately composed; a single object is the honest
  shape for one root-level effect.

## Consequences

- Blocks, `puck-base.css`, the shared field and both render paths (canvas and
  public) gain the same class from the same helper; absent `animation` leaves
  every existing document unchanged, so no migration is needed.
- One block gets one preset on its own root. Animating only the chevron of a
  Button uses the dedicated Icon block; richer targets or multi-effect
  choreography would extend this model later.
- Hover-triggered motion stays decorative: touch and keyboard users may never
  see it, and it conveys no information.
