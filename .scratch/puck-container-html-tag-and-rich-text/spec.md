---
Status: ready-for-agent
Type: spec
---

# Container HTML tag with whole-block links and clean public rich-text markup

## Problem Statement

The legacy Home's "Cosa dicono i nostri studenti" cue is a single
`<a href="#testimonianze">` wrapping both the badge text and the bouncing
chevron icon, so clicking either the badge or the icon (or the gap between
them) opens the same destination, and hovering anywhere on the stack changes the
badge background and the icon colour together. Rebuilding that cue in Puck with
a Container, a Button carrying the Smart link and an Icon with the Bounce
preset leaves the icon outside the anchor: the link lives only on the Button, so
clicking the icon or the empty area around it does nothing. The author has no
way to make a layout block itself a link, and adding a second link on the icon
would create two tab stops for one destination.

Other visual builders solve this with a semantic HTML tag on the layout
container: choosing the anchor tag turns the whole container into one link and
its children are styled to look like controls without being links themselves.
Puck's Container exposes no such choice — it always renders a `div` — so the
author either loses the legacy behaviour or reaches for a wrapper/hack that the
editor's model does not allow.

Separately, the published markup of rich-text blocks is not clean. A Heading
publishes `<h2>` followed by Puck's static rich-text shell
(`<div class="_RichTextEditor_…"><div class="rich-text"><p>…</p></div></div>`),
and a Text block publishes the same two wrapper divs around its paragraphs. The
wrappers come from Puck's own public rich-text renderer, not from the block;
the `<p>` comes from Tiptap's document schema and the stored HTML. Both `<div>`
and `<p>` are invalid content inside a heading (only phrasing content is
allowed), so the published page is verbose, flagged by HTML validators, and not
the markup a hand-written page would ship. The editor needs its wrapper for
inline editing, but the published page does not.

The author wants the Container's semantic tag (Elementor-style) to make a
whole-block link work with clean, valid HTML, and wants published rich-text
markup without editor wrappers and invalid nesting — without hardcoded CSS or
JavaScript, without breaking existing documents, and using the existing state
and styling model.

## Solution

### Container HTML tag and whole-block link

The Container gets an optional **HTML tag** choice in its Layout group, next to
its CSS ID. The control offers **Default** plus `div`, `section`, `article`,
`aside`, `header`, `footer`, `main`, `nav`, `a`. **Default** keeps the native
`div`, so every existing Container renders byte-identically and no migration is
needed. Any other choice becomes the Container's root element while keeping the
same box, styles, CSS ID, animation and canvas selection behaviour.

Choosing `a` reveals a **Link** field using the same Smart link model as the
Button (external URL with open-in-new-tab, Page, Post, Product, categories),
without a label: the accessible name comes from the content inside the
Container. When the link is present and resolves, the Container's root is a real
`<a>` wrapping all of its children, so the Heading styled as a badge, the Icon
and the space between them all belong to one link. When the tag is `a` but the
link is missing or cannot be resolved, the Container falls back to its native
`div` root. Leaving the anchor tag removes the Link control and the stored link
is ignored.

A link authored anywhere inside an anchored Container is invalid nested markup.
The editor warns the author in the properties panel when a linked Container has
a descendant that renders its own anchor (a Button with a link, a linked Image,
a card/list link, etc.); the warning does not block editing and never changes
what the published page renders.

The legacy cue is rebuilt with this structure: an anchored Container wrapping a
Heading styled as the badge and an Icon with Bounce. Hover needs no new state:
the Container's existing Typography base and Hover colours are inherited by an
Icon that authors no colour of its own, and the Heading's own Decoration Hover
state changes the badge background while the pointer is over the badge.

### Clean public rich-text markup

The published page renders Heading and Text rich text through a public-only
rich-text renderer instead of Puck's static rich-text shell. The two wrapper
divs disappear. A Heading publishes only phrasing content: its paragraphs are
flattened to inline content and later paragraphs are separated by `<br>`, so
`<p>Heading</p>` becomes `<h2>Heading</h2>` and multiple paragraphs become
`<h2>First<br>Second</h2>`. A Text block keeps its paragraphs inside its `div`
(valid HTML): `<div><p>…</p></div>`. Marks, links and highlights are preserved.

Tiptap-style schema normalization stays the boundary: the public path still
parses and serializes through the shared rich-text schema (safe link marks
included), produces identical markup in the SSR fallback and after hydration,
and never injects the raw stored string through a new path. The editor canvas is
unchanged — it keeps the overlay portal, `.ProseMirror`, `.rich-text` and the
`RichTextEditor` wrapper it needs for inline editing. Existing stored HTML and
documents need no migration.

## User Stories

1. As a backoffice editor, I want to choose an HTML tag for a Container so that
   I can give a layout block semantic meaning (section, article, nav, header…)
   without writing code.
2. As a backoffice editor, I want **Default** to keep the Container's native
   `div` so that existing documents and pages render exactly as before.
3. As a backoffice editor, I want the HTML tag control inside the Layout group
   beside the CSS ID so that I find semantic markup where I already set a
   block's markup options.
4. As a backoffice editor, I want the HTML tag control to appear only on the
   Container, not on other blocks, so that headings, buttons, images and icons
   keep their own native semantics.
5. As a backoffice editor, I want the tag choices to be a closed list —
   Default, `div`, `section`, `article`, `aside`, `header`, `footer`, `main`,
   `nav`, `a` — so that the document cannot carry arbitrary or unsafe tags.
6. As a backoffice editor, I want choosing the anchor tag (`a`) to reveal a
   Link field in the panel so that I can decide where the whole block goes.
7. As a backoffice editor, I want that Link field to be the same Smart link
   control as the Button's — external URL, Page, Post, Product and categories,
   with open-in-new-tab — so that linking a Container behaves like linking an
   existing block and survives renaming or moving entities.
8. As a backoffice editor, I want the Container's Link field not to ask for a
   label so that the link's accessible name comes from the content inside it.
9. As a backoffice editor, I want a Container tagged `a` without a link (or
   with a broken/unresolved link) to fall back to its native `div` so that no
   empty or dead anchor is published.
10. As a backoffice editor, I want switching the tag away from `a` to hide the
    Link control and stop rendering the link so that the block does not keep a
    hidden behaviour.
11. As a backoffice editor, I want the HTML tag to keep the Container's box,
    classes, style variables, CSS ID, animations and drag/selection behaviour
    so that changing the tag never changes how the block looks or is selected.
12. As a backoffice editor, I want an unknown or malformed stored tag to fall
    back to the native `div` so that hand-edited or future documents stay safe.
13. As a backoffice editor, I want the HTML tag choice not to be responsive
    and not to have visual states so that a block's structure does not change
    across Breakpoints or on hover.
14. As a backoffice editor, I want a Container tagged `a` with a resolved link
    to render one real `<a>` wrapping all of its children so that clicking the
    badge, the icon or the empty space between them opens the same destination.
15. As a backoffice editor, I want the anchored Container in the canvas to keep
    its anchor markup while cancelling navigation so that clicking it selects the
    block like any other link-bearing block.
16. As a backoffice editor, I want the CSS ID and the link anchor to coexist on
    the same root element so that a linked Container can still be an in-page
    destination.
17. As a backoffice editor, I want a warning in the editor when an anchored
    Container contains a descendant that renders its own anchor so that I know
    the published markup would contain a nested link.
18. As a backoffice editor, I want that nested-link warning not to block editing
    or alter the published render so that existing compositions keep working
    until I fix them.
19. As a backoffice editor, I want the warning to be editor-only so that the
    published page contains no editing attributes, classes or bytes.
20. As a backoffice editor, I want no HTML tag control on the document roots so
    that the page, header and footer keep their own document semantics.
21. As a backoffice editor, I want to rebuild the legacy "Cosa dicono i nostri
    studenti" cue with an anchored Container wrapping a Heading styled as a
    badge and an animated chevron Icon so that the whole stack is clickable and
    the page links to `#testimonianze`.
22. As a backoffice editor, I want the icon inside the linked Container to
    inherit the Container's hover colour when it authors no colour of its own so
    that the hover matches the legacy group hover without a new state.
23. As a backoffice editor, I want the Heading badge's own Hover state to change
    its background so that the badge still gives pointer feedback.
24. As a backoffice editor, I want the Container's Smart link to be resolved by
    the same server-side Smart link resolution as every other block so that no
    second resolution path is introduced.
25. As a visitor, I want clicking any part of a linked Container to follow the
    same destination so that small targets like an icon are not dead zones.
26. As a visitor, I want a linked Container opening in a new tab (when chosen)
    to carry the proper target and rel attributes so that external destinations
    follow the same rules as a Button.
27. As a visitor using a keyboard or screen reader, I want the Container to be
    one focusable link with one accessible name derived from its content so
    that I do not tab through duplicated links for the same destination.
28. As a visitor, I want an unlinked or malformed-tag Container to render as a
    normal `div` so that nothing behaves unexpectedly.
29. As a backoffice editor, I want all existing Containers without an authored
    HTML tag to publish byte-identical markup so that no page needs migration or
    review.
30. As a backoffice editor, I want a Heading with default content to publish
    just `<h2>Heading</h2>` without editor wrapper divs or a paragraph so that
    the published heading is valid, semantic HTML.
31. As a backoffice editor, I want a Heading with several paragraphs to publish
    them as inline content separated by `<br>` inside its heading element so
    that no block-level element sits inside the heading.
32. As a backoffice editor, I want a Text block to keep its `<p>` paragraphs
    inside its `div` without the editor wrapper divs so that text content stays
    valid and readable markup.
33. As a backoffice editor, I want bold/italic marks, inline links and
    highlights authored in a Heading or Text content field to survive the clean
    public render unchanged so that formatting is not lost.
34. As a backoffice editor, I want an empty Heading or Text content field to
    publish an empty root with no placeholder and no wrapper so that empty
    blocks keep their current size and behaviour.
35. As a backoffice editor, I want the editor canvas rich-text editing
    experience (caret, formatting toolbar, action bar, click selection, drag) to
    stay exactly as it is so that cleaner public markup costs nothing while
    editing.
36. As a visitor, I want the public page to contain no `RichTextEditor` CSS
    module class, no `.rich-text` wrapper and no `contenteditable` attribute so
    that the published DOM stays clean and free of editor bytes.
37. As a visitor, I want the server-rendered rich-text markup and the hydrated
    markup to be identical so that no hydration mismatch or flash of different
    content occurs.
38. As a maintainer, I want the public rich-text renderer to keep using the
    shared rich-text schema and safe link allow-list so that stored HTML remains
    normalized and unsafe links remain degraded, without adding a new HTML
    injection path.
39. As a backoffice editor, I want documents saved before this change to render
    identically through the new public rich-text renderer so that no content
    migration is needed.
40. As a backoffice editor, I want styling of rich-text blocks to look the same
    after the wrapper removal so that paragraph spacing, empty-paragraph rules
    and typography are unchanged on the published page.
41. As a maintainer, I want the trade-off and the new public-only seam documented
    in the canvas guide and the relevant ADR so that the divergence between
    canvas and public rich-text markup is explained and the old "wrapper is the
    price of inline editing on the public page" assumption is retired.
42. As a maintainer, I want the **HTML tag** term in the glossary and the Button
    block definition updated so that the vocabulary reflects that a Container
    can now author a standalone Smart link too.

## Implementation Decisions

### Container HTML tag

- The feature belongs to the Container block only. No other block gets an HTML
  tag property; Heading keeps its `level` field, Button and Image keep their
  native link-driven roots, Icon keeps its `<svg>` root.
- The HTML tag is an optional, non-responsive value stored alongside `cssId`
  in the Container's Layout value, e.g. `styles.base.layout.htmlTag` with the
  closed union `"default" | "div" | "section" | "article" | "aside" |
  "header" | "footer" | "main" | "nav" | "a"`. Absent, `"default"` and unknown
  values all mean the native `div` root; only explicit non-default values are
  stored (sparse storage, like the animation prop).
- Layout is a shared group, so the control is opt-in through the Layout field's
  per-block options (the same pattern as the existing container-controls and
  CSS ID toggles), not through a new Container-only accordion. The control sits
  beside CSS ID and uses the existing panel control styles; it is not
  responsive and has no states.
- A new top-level Container prop `link?: LinkProps` (the existing Smart link
  type) is the whole-block destination. The Link field reuses the existing
  shared Link control with its label hidden and appears only while the HTML tag
  is `a`; Puck's conditional field resolution can gate it. The label-less
  control means the accessible name is the Container's text content.
- Rendering resolves the root element once in the shared Container render path
  used by canvas and public page, so the two cannot drift. The root is:
  - the native `div` when the tag is absent/default/unknown;
  - an anchor when the tag is `a` and the link resolves to a href, carrying the
    same class/style/id/animation/drag-ref contract as the slot surface;
  - the native `div` when the tag is `a` and the link is missing or unresolved.
- The link uses the existing `InlineSmartLink` behaviour/contract: the canvas
  cancels navigation in capture phase with the shared inert-anchor helper, the
  published page keeps the real anchor semantics, `prefetch={false}` and
  target/rel follow the existing open-in-new-tab rule. No wrapper element is
  added around the block root.
- No new Smart link resolution path is added. The Container's top-level link
  prop flows through the existing recursive Smart link resolution pass used by
  pages, drafts, regions and layout previews.
- Nested-link handling is an editor-only warning. The editor detects when a
  Container whose tag is `a` with a link has a descendant that renders an
  anchor (Button with a link, Image with href, link lists/Copyright/Navbar
  cards, collection cards, rich-text inline links where detectable) and surfaces
  a non-blocking warning in the properties panel. The render path is unchanged;
  no runtime degradation to span/non-link is introduced.
- Hover is not extended with a new state. The legacy cue uses existing
  Typography/Decoration base and Hover states plus CSS inheritance: Container
  Typography base/Hover colours are inherited by an Icon with no authored
  colour, and the Heading badge uses its own Decoration Hover state. The
  deferred "ancestor/group hover" state is not part of this spec.

### Public rich-text renderer

- The public Puck render path gets a public-only rich-text field transform (the
  transform seam exposed by Puck's `<Render>` for richtext fields), configured
  where the public render config is assembled. Editor config, field descriptors
  and the editor transform stay unchanged.
- The public transform uses the shared rich-text schema normalization
  (`generateJSON → generateHTML` through the same Tiptap extensions, including
  the link allow-list and highlight handling) and emits block-specific markup:
  - Heading: phrasing content only, paragraphs flattened, later paragraphs
    separated with `<br>`; no `<p>`, `<div>` or wrapper; existing marks, links
    and highlights preserved.
  - Text: paragraphs under the block root as today's `<p>` elements, with the
    two wrapper divs removed.
  - Empty content: empty root, no wrapper, no placeholder.
- Server rendering and hydration must produce the same markup. Either the
  client renderer runs behind a fallback that already matches the clean markup,
  or the renderer is made server-safe; a fallback that emits the old wrapper or
  raw stored HTML while the client emits clean markup is not acceptable.
- The schema-normalization boundary stays: no direct injection of the raw stored
  string in a new path and no new sanitizer dependency for now. The safe link
  allow-list behaviour remains.
- CSS: selectors in the shared Puck stylesheet that depend on `.rich-text` or
  editor-wrapper structure must be adapted so published rich-text looks the
  same (paragraph rhythm, first/last child margins, empty paragraph behaviour,
  lists/headings inside Text). Rules that only exist for the editor wrapper
  stay editor-only or are scoped so they do not require the removed public
  wrapper.
- The editor canvas keeps the overlay portal, `.ProseMirror`, `.rich-text` and
  the `RichTextEditor` wrapper because selection, text editing mode, the
  formatting toolbar, action bar, drag lock and CSS need them. The public page
  is allowed to differ from the canvas by containing no editor wrapper; no
  editor behaviour or markup should change.
- Documentation and decisions: update the canvas guide's rich-text section and
  the relevant ADR (ADR-0041) to record that the published page now uses a
  clean public-only renderer and that the previous trade-off only applies to
  the canvas. Keep the **HTML tag** glossary entry and the updated **Button
  block** entry aligned with the implementation.
- No Prisma schema change, no API contract change, no document migration, and
  no new environment variable or dependency.

## Testing Decisions

Test external behaviour through the highest existing seam; avoid asserting
private helpers or implementation internals. The ideal is one seam per feature.

### Seams

- **Container seam:** render the Container through the shared block render path
  (`renderContainerBlock` → slot surface) with a stub slot, as the Button tests
  do. Assert root tag choice, single-root contract, classes/style variables/CSS
  ID/animation/drag-ref composition, anchor href/target/rel and the `div`
  fallback for missing or unresolved links. Extend the canvas inert-anchor test
  to cover an anchored Container (click and middle-click cancelled in the
  editor, live links on the public path). Prior art: Button block render tests,
  Image block root/anchor tests, CSS ID tests, `inline-roots` and
  `animation-blocks` parity guards, `render-pipeline` canvas/public parity.
- **Panel seam:** test the Layout field's per-block opt-in (HTML tag control
  shown only where enabled, hidden for the document root and other blocks), the
  conditional Link field visibility tied to the `a` tag, sparse storage of the
  tag in the Layout value and the default absence rendering identically. Prior
  art: layout CSS ID field tests, style group accordion tests, Button content
  field tests.
- **Nested-link warning seam:** test that the editor surfaces the warning for a
  linked anchored Container with a linked descendant and does not surface it for
  a clean composition; assert no warning bytes/labels leak into the published
  markup. Prior art: editor panel copy tests and canvas editor-config tests.
- **Rich-text seam:** render Heading and Text through the public Puck `<Render>`
  path (the same path used by Text block tests) and assert exact public DOM:
  no wrapper class/divs, `<h2>` phrasing-only with `<br>` between paragraphs,
  `<p>` preserved for Text, marks/links/highlights, empty content, and
  SSR/hydration agreement. Keep editor rich-text tests untouched as the guard
  for canvas editing. Prior art: Text block render tests, Heading block tests,
  rich-text link/highlight/field tests, render-pipeline parity.

### Browser probe

A browser probe against the agent database is required for the canvas
interactions that happy-dom cannot fully reproduce: selecting/dragging an
anchored Container in the canvas, its inert click, the nested-link warning in
the panel, and the published page showing one anchor around Heading + Icon with
the expected hover colours. For the rich-text cleanup, a probe verifies the
published Heading/Text DOM has no editor wrapper and still matches the canvas
typography/spacing visually.

### Verification

Run the usual checks: lint, typecheck, doc citations, the full test suite and
the production build against the agent database for changes touching routing,
config or schema.

## Out of Scope

- HTML tag property on any block other than the Container (including document
  roots, Heading level unification, Icon wrapper, Button/Image tags).
- Unifying or migrating Button's `button.link` or Image's `image.href` into the
  new Container link prop; Button and Image keep their native link models.
- Runtime degradation of nested links to spans/non-interactive text; only an
  editor warning is in scope.
- An ancestor/group-hover state in the style system ("Hover del contenitore");
  it remains a deferred idea for a future spec.
- A new rich-text sanitizer dependency, direct raw-HTML public rendering, or
  supporting non-editor write paths.
- Changing the stored Heading rich-text schema (inline-only storage) or any
  content/version migration.
- Changing rich-text editing UX in the canvas (caret, toolbar, text editing
  mode, portals).
- Arbitrary HTML tags outside the closed list, custom CSS, arbitrary classes or
  JavaScript click handlers.
- Refactoring unrelated Puck blocks, page rendering or CSS beyond the selectors
  needed for the wrapper removal.

## Further Notes

- Legacy reference: the hero anchor in the legacy Home wraps a Badge with the
  label "Cosa dicono i nostri studenti" and a `ChevronDownCircleIcon` with
  `animate-bounce`; the target is the native fragment `#testimonianze` with
  global smooth scrolling and a scroll-margin on the reviews section. In Puck
  the destination is authored through the reviews section's CSS ID
  (`#testimonianze`) and the Container link's external URL/anchor target; the
  icon uses the existing Bounce animation preset on the Icon block root.
- Legacy hover parameterisation without a new state: Container (`a` tag, link
  `#testimonianze`) with flex column, centred items, 1rem row gap and Typography
  base colour for the resting icon plus Hover colour (`primary`); Heading styled
  as the badge with its own text colour, background, padding and radius plus its
  own Decoration Hover background; Icon with Bounce (Always), size 2rem and no
  authored colour so it inherits the Container's computed colour and hover
  change. The only difference from the legacy is that hovering only the icon
  keeps the badge background unchanged; accepted for now.
- The two workstreams are independent and can be split into two tickets: the
  Container HTML tag + link (including the nested-link warning and hover
  composition guidance) and the clean public rich-text renderer (including CSS,
  docs and ADR updates).
- Risk to watch in the rich-text work: the current public path relies on a lazy
  client Tiptap renderer with an SSR fallback that injects raw stored HTML;
  removing the wrapper must not reintroduce raw injection or create a hydration
  mismatch. CSS hooks tied to `.rich-text` and the shared Puck stylesheet rules
  for `p:empty` and typography rhythm must be covered by tests.
