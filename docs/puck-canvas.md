# The Puck canvas in this project

Puck 0.24 renders the editor canvas into an iframe (`#preview-frame`) and treats each block's
root element as the thing it selects, drags and outlines. The canvas is therefore structurally
different from the published page, and a change that looks right in one can be wrong in the
other.

Read these in order:

- `docs/adr/0040-one-element-tree-in-canvas-and-page.md` — why the two paths draw the same tree.
- `docs/adr/0042-text-editing-mode-and-the-canvas-lock.md` — why a text block is locked, and the
  Puck rule the gate compensates for.
- `src/puck/types.ts` (`BlockDragRef`) — where a block's root is.
- `src/puck/utils/inert-anchor.ts` — the click contract, in full.
- `.agents/skills/puck` — Puck's own API. Start from `https://puckeditor.com/llms.txt`, then
  fetch the page's `.md`; the skill's `references/` cover integration and troubleshooting.

## The block root

Every block declares `inline: true` — the only branch that skips Puck's wrapper — and attaches
`puck.dragRef` to its own root element. The ref goes on the element that also carries the
block's root classes (`puck-dim`, `puck-block-root`, plus `puck-layout` for the slot blocks),
never on a child and never on a wrapper the block renders for its own layout.

A block whose root is an anchor is the awkward case: the anchor *is* what Puck selects, so it
keeps its `href`, `target` and `rel` while editing.

The root may also carry the author's CSS ID from the Layout field. It is normalized at render
time and applied on both paths; a block without one emits no `id` attribute.

## Clicks while editing

Puck attaches a native `click` listener to the block root and calls `stopPropagation()` there.
React delegates its handlers to the container the canvas portal renders into, so a bubbling
`onClick` on a block-root anchor never runs and the browser follows the link. The capture phase
runs before that listener and still reaches the browser; `next/link` bails on
`defaultPrevented`.

`getInertAnchorProps(editing)` is the shared implementation. Every block whose root can be an
anchor spreads it: `InlineSmartLink` for the Button block, the NavbarBlock entries and a
Container whose HTML tag is `a` with a resolved Smart link, `ImageBlockUi` for a linked image.
The Footer's server-rendered blocks (Link list, Copyright) reach the same handler through an
editor-only render: their `index.tsx` passes `puck.isEditing`, while the public entry keeps
calling the shared server-safe render (Copyright through its server renderer), so the
published footer still ships no JavaScript for them.

## Fragment links

A Smart link whose href is only a fragment (`#section`) navigates inside the
current document, so `InlineSmartLink` renders it as a native `<a>` instead of
`next/link`. The browser repeats the fragment scroll on every click, including
a click when that hash is already in the URL. `next/link` runs the click
through the App Router, which treats a same-hash click as a same-URL navigation
and does not scroll (`vercel/next.js#88986`).

A full URL that points at the current page with a fragment (`/#section` or the
absolute address) still renders through `next/link`, so links to other pages
keep client-side navigation. `SmartLinkAnchor` intercepts only the repeat
click whose href matches the exact address already loaded (same path, query and
hash) and scrolls to the fragment target itself; every other hash change stays
with Next's hash-only navigation. Both branches keep the canvas inert click
contract from `getInertAnchorProps`.

## Nested-link warning

A Container whose HTML tag is `a` with a link target (external URL or entity Smart link) and a
descendant that renders its own anchor (Button with a link, Image with an href, Link list,
Copyright, Navbar entries, LatestPosts/Products collection cards, an anchored nested Container, or a
safe rich-text inline link in Heading/Text) shows a non-blocking warning in its properties panel: a
link inside a linked Container is a nested link. The warning is rendered by the Container's
editor-only inline link section inside the Layout group, directly under the Smart link fields, and
adds nothing to the block render. It does not block editing, saving or publishing, and the
published markup stays exactly what the composition renders, nested anchors included; no runtime
span/link degradation is introduced.

## Canvas and page emit the same markup

`puck.isEditing` may change behaviour, never markup. `render-pipeline.test.tsx` compares the
editor config and the render config on the same tree; `canvas-link-inert.test.tsx` compares the
canvas against the published and server-rendered output for the blocks that carry editor state.
The published page has no editor attributes. Rich-text blocks are the one difference inside the
block root: the canvas keeps Puck's editor wrapper for inline editing, while the public rich-text
transform emits clean root-owned markup (see Inline text editing). `data-text-editing` is the same
kind of attribute: it names the one block in text editing mode and is written only in the canvas,
so at rest a text block's markup is the page's.

The Content block (registry key `PostBody`) reads the entity's TipTap document from the template render's Puck metadata.
Both paths use the same document renderer; the server-only embedded product card is injected by the
public server entry, while the canvas draws an inert placeholder for that node so no database query
enters the editor bundle. The Product gallery block is offered only in the product detail template
palette and reads the product's gallery from the same metadata snapshot in editorial `sort` order,
and renders nothing publicly when the product has no gallery. On an archive template the collection
blocks (`LatestPosts`, `Products`) read the page's category context from the metadata and list that
category's entities instead of their authored filter; the builder passes the sample category's
filtered collections snapshot through the same metadata, and the category field is replaced by the
context note in the panel. The `Products` collection is not offered in the post detail template
palette; `PostBody` (Content), `LatestPosts` and `Reviews` are shared by every template palette.

The Widget sidebar block (template palette only) renders the enabled `POST_SIDEBAR` widgets in their
editorial `sort` order through the same legacy widget components the hard-coded post sidebar uses,
wrapped by default in the legacy sticky container (`offsetTop` 100, `offsetBottom` 20). When the sticky
wrapper is used, the block root carries `puck-sidebar-sticky` on both paths; `puck-base.css` applies
native CSS sticky (`top: 0`, since the canvas has no site header to clear) only in the canvas through
`[data-puck-component]`, because `react-sticky-box` listens to the parent window outside Puck's canvas
iframe. The published page keeps the legacy container. The public
server render queries the enabled widgets and passes the viewed post's categories on a post detail
template, so a "current category" widget-post filter matches the post being viewed; other templates
pass no post context. The builder reads the same resolved widget list once server-side, filtered
against the sample post's categories for a post detail template, and passes it through the
collections metadata snapshot for the canvas (the canvas renders the matching data views, never
querying from the browser). An empty sidebar renders nothing publicly and keeps a selectable marker
in the canvas.

The Action button block (template palette only, offered only in product detail templates) is one
generic block backed by the code-registered product action catalog (`product.checkout`,
`product.download`, `product.submission`). It reuses the Button's visual fields (label, variant,
icon, styles, animation) but has no link target. The viewed product's context travels through Puck
metadata from the server template render and the builder sample snapshot: identity, slug/url, type,
acquisition mode, linked form and hydrated form content, title, cover, site name for the download
consent line, and only the boolean Stripe checkout availability, never integration secrets. An
action not applicable to the current product renders no button publicly while the canvas keeps a
selectable marker with the reason; a paid product with Stripe unavailable keeps the legacy
checkout-unavailable notice. The public checkout and download actions run the same Stripe redirect
and gated download modal flows as the legacy product page, and the submission action links to the
product's submission sub-route.

The Post terms block (template palette only, offered only in post detail templates) renders the
viewed post's own terms: an optional label row (the tag icon behind a show-icon toggle plus a
plain-text label whose empty value hides the row) above linked Badge chips at the legacy
`/blog/<slug>` address shape. The label row and chips use explicit classes instead of the legacy
`.tags` utility, so the canvas and the published page match: no separator lines and no default
bottom margin (the author adds a Separator block or Spacing when wanted). A taxonomy select chooses the post's Tags
(default) or Categories. The post context travels through Puck metadata from the server template
render for the viewed post and from the builder sample snapshot for the sample post, so the canvas
follows the `?sample=` picker; neither path queries from the browser. A post with no terms in the
chosen taxonomy renders nothing publicly, while the canvas keeps a selectable marker in that case;
missing or malformed context degrades to the same empty state.

The Author box block (template palette only, offered only in post detail templates) renders every
author of the viewed post in editorial `sort` order with the legacy look: the automatic heading
("Autore dell'articolo" for one author, "Autori dell'articolo" for several, or a plain-text
override), each author's circular grayscale avatar frame, name and biography. Toggles show or hide
the avatar and biography, and a layout select places the avatar on the left (the legacy default) or
on top. The post context's authors travel through the same Puck metadata from the server template
render and the builder sample snapshot, so the canvas follows the `?sample=` picker and never
queries from the browser. Missing avatars or biographies omit their frame or paragraph, and a post
with no authors renders nothing publicly while the canvas keeps a selectable marker; missing or
malformed context degrades to the same empty state. Social links are omitted because the user
model stores no social URLs.

The Newsletter block (template palette only, offered only in post detail templates) reproduces the
legacy newsletter box without the legacy `.snippet` border: the block root carries `puck-deco` and
the `puck-newsletter-box` class of Style variables for the box padding, background and radius (no
border; the author adds one via Decoration when wanted), while an inner wrapper carries the flex
column layout. It submits through the shared newsletter client form and the existing
subscription action, leaving double opt-in, the confirmation email, `form.submitted` against the
internal newsletter Form identity and the absence of a FormSubmission unchanged. Its main copy is one
inline rich-text field using the Text descriptor (double click, Enter on the selected block, the
action-bar button, locked until armed, the shared empty placeholder, dynamic-token chips) and its
public path emits clean root-owned HTML through the rich-text transform; the privacy note is an
inline link in that copy and the legacy iubenda privacy address is not carried into the block (the
default copy ships an editable relative `/privacy/` link). The short sidebar fields
carry the legacy Italian form copy, the settings-dependent defaults compose the `settings.siteName`
and `settings.contactEmail` tokens (resolved against the sample in the canvas and the Installation on
the page), the submit-button variant offers default, secondary, outline and ghost, and `formLocation`
defaults to `blog_post_bottom`. The success-only GTM event keeps `event: "newsletter_signup"` and
`form_type: "newsletter"` fixed and sends the authored `form_location`; while editing the form is
inert (no subscription call, no reCAPTCHA token) and the canvas keeps the published markup.

A Page template's canvas previews its Dynamic values through the same pure resolver the published
render uses. The builder page reads the sample entity server-side once, builds the entity plus
settings sources map and passes it, with the sample identity, through Puck metadata; each template
editor block resolves its plain props and whole-value unions against that map before rendering
(`src/puck/template/preview.tsx`). Puck's transformed inline rich-text and slot props are live
editor fields, so the preview passes them through untouched rather than replacing the raw stored
tokens with resolved sample text. The sample pick is builder state in the `?sample=` URL parameter,
never a field on the template.

The template editor draws the same read-only Site layout preview around the template content as the
page builder: the Header and Footer regions sit around the template canvas at the selected
Breakpoint, resolved draft/live/default with the same status chips, toggled from the builder header
where they are offered whenever the editor receives a Site layout. The public templated route
already renders inside the shared `(home)` layout, whose regions are the page's header and footer,
so the canvas shows the template in that context; the preview itself is read-only editor chrome
and never becomes part of the template document.

The dynamic-value picker reads its catalog from `metadata.dynamicValues.sources`: the template
builder sends the page type's entity + settings definitions with their sample previews, while a
normal Page sends the settings-only sources and the editor resolves them on the canvas with the
same pure resolver. One popover
(`src/puck/fields/dynamic-values/`) lists only the sources compatible with the field kind, grouped
by context, searchable, each row previewing its sample value; the in-field `{}` button and typing
`{{` both open it. Whole-value image and link fields store one dynamic union (`DynamicImageRef`,
`DynamicLinkRef`) and show the chosen source as a chip/preview in the editor. Content fields stay
plain text in Tiptap: the editor shell adds a view-only `DynamicTokenChip` ProseMirror decoration for
the `{}` chip, so marks apply and neither the stored document nor the published page carries chip
markup. Save warns non-blockingly about `{{ key }}` tokens outside the registry; the published
render keeps the fail-safe literal.

## Style state preview

Decoration and Typography Hover are authored under
`styles.states.hover.decoration` and `styles.states.hover.typography`, and the
saved state Style variables (`--bgc-h-d`, `--fs-h-d`, ...) are emitted on the
block root in both the canvas and the public page. Only the selected block's
root previews a state in the editor: the style-state preview gate
(`src/puck/editor/style-state/`) subscribes to the editor store and writes
`data-puck-state="hover"` on that root imperatively, from outside React, so
selecting Hover never saves or re-renders a document change. The field only
changes the session store's preview state.

`puck-base.css` reads the published state from
`.puck-deco:not([data-puck-component]):not(span.puck-button):hover` and
`.puck-typo:not([data-puck-component]):not(span.puck-button):hover`, and the
preview from `.puck-deco[data-puck-state="hover"]` and
`.puck-typo[data-puck-state="hover"]`. The attribute never exists on the
published page, and the published selectors do not match a canvas block or a
target-less Button's text fallback. Blocks whose Decoration paints a child
surface (Image) keep their base-only Decoration group instead of opting into
root Hover.

Hover stays per element, with no ancestor or group-hover state. An anchored
Container's Typography base and Hover colours are inherited by a child Icon
that authors no colour of its own, while a sibling Heading badge changes its
background through its own Decoration Hover state. Hovering only the icon
therefore changes the inherited icon colour but leaves the badge background
unchanged; an ancestor/group hover state is not provided.

## Animation presets

A block may carry an optional `animation` prop beside `styles` (`{ preset?, trigger? }`),
with `trigger` stored only as `"hover"` and omitted for the default Always. The preset is
a closed, code-defined id: `getAnimationClassName` in `src/puck/utils/animation.ts`
validates it and returns `puck-anim-<preset>` (plus `puck-anim-hover` for a hover
trigger), and every block render passes that class to its existing single Block root in
both canvas and page without a wrapper. The keyframes, fixed timings and hover contract
live in `puck-base.css` under `puck-anim-*` names. A hover-triggered pair suppresses the
loop until the root matches `:hover`, `:focus-visible` (for focusable roots) or the canvas
preview marker `[data-puck-state="hover"]`, then stops when that condition leaves.
`prefers-reduced-motion: reduce` disables Always and hover-triggered presets alike, in
addition to the existing hover transitions. Documents without `animation`, or with an
unknown or malformed value, emit no animation class. The page, header and footer document
roots declare no Animations field and do not read a stored root animation.

The shared Animations field (`src/puck/fields/animation/`) shows the current preset with
a live preview dot and opens a `SidebarDialog` grid of None plus the eight presets.
Clicking a tile applies it and closes the dialog immediately; None clears the prop.
With a preset selected, a **When** control switches between Always and On hover; Always
removes the sparse `trigger` key and On hover stores `trigger: "hover"`. Preview dots use
the base preset class regardless of trigger. An On hover preset also shows a Preview on
hover control: activating it sets the store's session-only animation preview group, so the
selected block root receives the temporary `data-puck-state="hover"` marker through the
same gate as the style-state preview and the preset plays in the canvas without writing to
the document. Changing selection or unmounting the field clears it. A hover style State
and a hover-triggered animation remain independent axes stored under `styles` and
`animation`; both can coexist on one block and read their own rules from the same
temporary marker. Every page and site-region block declares the field after its style
groups.

## Inline text editing

`Heading` and `Text` write their text on the block itself, not in the sidebar. Both mount the
shared `richtext` field from `src/puck/fields/rich-text/` with `contentEditable: true` and
`visible: false`: Puck draws no control for the field, so size, spacing, typography, layout and (on
`Heading`) the level stay in the sidebar and the text does not. The field is still declared in
the descriptor — the canvas transform reads the raw field, only the sidebar honours `visible`.
Re-showing the sidebar field is the way back from a canvas regression; `createRichTextField` is
the one place that decides both flags.

A text block has two states, because the editor Puck mounts permanently would otherwise swallow
every press (ADR-0042):

- **Locked text block** (default): the editor's descendants are out of hit-testing, so a click
  selects the block, a long press with movement drags it like any other block, and no caret enters
  the text. `Enter` does nothing until the block is selected; on a selected block it opens the
  mode.
- **Text editing mode**: the caret is live where you clicked and the editor is normally editable.
  Enter it with a double click on the text, `Enter` on the selected block, or the action bar's
  **Edit text** button; leave it with `Esc`, **Done**, a click on another block or a press on the
  page background. One block at a time is in the mode, and neither a new session nor the
  interactive preview inherits it. The button is the entry that always works on touch, where a
  double tap belongs to the browser's zoom.

The lock is a stylesheet rule keyed to an editor attribute, not markup. `puck-base.css` §7 removes
the pointer from `[data-puck-overlay-portal]` **and every descendant** of a text block, because
Puck forces `pointer-events: auto !important` on both; the armed rule gives it back when the block
root carries `data-text-editing`. The attribute is written imperatively from the editor store, only
in the canvas, and only while that block is armed — so arming does not re-render the block, and at
rest the canvas emits the same markup as the page.

Inside the mode the editor is Puck's, not ours. It holds the caret and Puck sets
`currentRichText`, which mounts `renderInlineMenu` in the block's **action bar**, anchored to the
block's top-right, for as long as the field has focus. There is no menu anchored to the
selection — a word-level bubble is the evolution ADR-0041 records, not this implementation.
`Heading`'s toolbar is bold, italic, underline plus link, text colour and highlight colour;
`Text` adds `HeadingSelect` and `ListSelect`. Each block's allowed extensions live in `presets.ts` and are
imported by the public render config too, so a keyboard shortcut cannot produce markup the
published page resolves differently.

Leaving the mode hands the editor back to Puck: the block root takes the focus (Puck clears the
toolbar only on a blur that names a `relatedTarget`) and the DOM selection is collapsed. The block
stays selected, so a second `Esc` — or a click elsewhere — deselects it. The action bar override
also hides the formatting toolbar whenever the block is not armed, because Puck's richtext state
outlives the block and undo/redo would otherwise bring a toolbar back on a locked block. While the
caret is live, the action bar's drag handle is the way to move the block: dnd-kit refuses presses
inside `[contenteditable]`, so the grip (`dnd.enableDragHandle`) is the only drag in that state. The
drag moves the focus out of the iframe editor, so the block stays in the mode but the caret and
toolbar come back with the next click in the text.

The editor is a descendant of the block root, never the root:

- `Text`'s root is a `<div>`. A `<p>` cannot contain Puck's block-level editor wrapper or the
  authored paragraphs.
- `Heading`'s root is the real `<hN>`, and in the canvas Puck's wrapper
  (`<div data-puck-overlay-portal>` around its editor container and a `.rich-text` box) lands
  inside it with a `<p>` around the text. That editor-only markup is outside a heading's content
  model, but browsers do not repair it, SSR keeps the element intact and crawlers read the heading
  text. It is the price of inline editing in the canvas, not of a real heading: published Heading
  and Text markup is clean and public-only, and ADR-0041 records the distinction.

On the published page the block does not use Puck's static rich-text shell. The public render
config installs a public-only `richtext` field transform (`src/puck/fields/rich-text/public-render.tsx`)
that resolves the stored value through the shared schema and places clean HTML on the block root.
`Text` emits its paragraphs directly under its `<div>`, with no `_RichTextEditor_` CSS-module wrapper,
no `.rich-text` wrapper and no `contenteditable`. `Heading` emits only phrasing content inside its
`<hN>`: paragraphs are flattened to inline content and later paragraphs are separated by `<br>`, so
the default `<p>Heading</p>` publishes `<h2>Heading</h2>` and `<p>First</p><p>Second</p>` publishes
`<h2>First<br>Second</h2>`. In both blocks marks, allow-listed inline links and highlights survive,
empty content publishes an empty root, and the server and hydrated markup match. The shared
`.puck-rich-text` rules in `puck-base.css` carry the paragraph rhythm, empty-paragraph and
whitespace behaviour so the page keeps the canvas spacing. The canvas keeps the overlay portal,
`.ProseMirror`, `.rich-text` and the wrapper because selection, Text editing mode and the action bar
toolbar depend on them; the old "wrapper on the published page is the price of inline editing"
trade-off is retired.

The toolbar is part of the action bar, which Puck portals into the canvas iframe. The link and
both colour panels must portal there too: `getRichTextMenuPortalContainer(editor)` returns the
body of the editor's document, and every panel carries `data-puck-rte-menu`, the marker Puck
checks on blur to keep the toolbar mounted while focus moves into a panel. A panel portalled into the
parent document opens at the wrong coordinates, outside the frame. Puck's own `HeadingSelect`
and `ListSelect` menus are the exception: they portal into the editor window, but they are
anchored to the action bar and therefore still land above it, so they do not need a container.

`.puck-rich-text` on both roots supplies the authored rhythm in `puck-base.css`: paragraph gaps,
list markers and indent, and the `em` heading scale that follows the block's font. An empty
block renders its container in both paths — the root must stay selectable — but only the canvas
shows the hint, because `@tiptap/extension-placeholder` draws it as an editor decoration and
never writes it to the document. On the page the empty container has zero height.

## Verify in a browser

A happy-dom test that does not reproduce Puck's listener passes on broken code — the first
canvas-link fix shipped that way. `mimicPuckSelection` in
`src/puck/__tests__/helpers/puck-selection.ts` reproduces the listener for the unit tests; a real browser run is still what settles a canvas
change:

```
node scripts/browser-probe.mjs --url <builder> --frame preview-frame --target a --text Blog
```

`docs/agents/browser-probe.md` covers the flags and the report; `--frame` is how the probe
reaches into `#preview-frame`. The inline editing flow needs several actions in one run (click, type,
select, toolbar, save), so a multi-step flow imports `runProbe` or drives CDP directly; the
probe's single-action run is enough for the link and colour panels.

### Upgrade checklist

Use this after every Puck upgrade. It is the interactive half of the contract that the tests can
only pin structurally; a failed step means the upgrade is not acceptable yet. Open a page with a
`Heading` and a `Text` block in the builder:

- [ ] Click the Heading: the block is selected, no caret enters the text, the block action bar
      appears at its top-right with **Edit text**, and there is no separate selection bubble.
- [ ] Press on the text, hold about 250 ms and move 20 px: the block reorders like any other
      block, with a drop indicator as it travels (the text is the drag handle, not a dead zone).
- [ ] Double click a word: the caret lands inside that word, the formatting toolbar appears in the
      action bar and the button says **Done**. `Enter` on the selected block opens the same state,
      and with the caret live the action bar's grip drags the block — the drag takes the focus, so a
      click in the text brings the caret and toolbar back.
- [ ] `Esc` leaves the mode: toolbar unmounted, block still selected, focus on the block root,
      selection collapsed; a second `Esc` deselects. A click on another block or on the page
      background also leaves the mode, and only one block is ever in it.
- [ ] The sidebar shows `Layout`, `Size`, `Spacing`, `Typography` and `Decoration` for both
      Heading and Text, plus `Level` on the Heading — no text field.
- [ ] The Typography panel offers `Line height`: choosing a font-size preset shows its paired
      default as the placeholder when no override is set, a named override writes an explicit value
      and reset returns to the paired default.
- [ ] Bold, italic and underline apply from the toolbar and survive a click outside the text.
- [ ] The link panel opens inside `#preview-frame`, applies an href, removes it, opens the href
      in a new tab, and writes `target="_blank"` plus `rel="noopener noreferrer"` only when
      "Open in new tab" is checked.
- [ ] The text-colour and highlight-colour panels open inside `#preview-frame`; a theme colour,
      a palette colour and a custom colour apply to the selection, and "Remove colour" clears only
      that property without disturbing the other colour, links or emphasis marks.
- [ ] On the Text block, `HeadingSelect` turns a paragraph into H1–H6 and back; `ListSelect`
      produces a bulleted and a numbered list and turns it back into a paragraph.
- [ ] `Ctrl+B`/`Ctrl+I`/`Ctrl+U` format the selection, while the shortcuts for strike, code,
      blockquote and alignment do nothing (the options are off, not just the buttons).
- [ ] Clearing a block shows "Add a heading" or "Start writing" at the caret; Save, reload, and
      the block is still empty with its hint, and the stored document has no hint.
- [ ] The left column's **Outline** tab scrolls: on a document longer than the column, the layer
      tree scrolls vertically while its header stays put, and the **Widgets** tab still scrolls
      through its own scroll area. This is the one contract that lives in Puck's internals — its
      layers box is a `min-height: 0; overflow: auto` flex child, so the tab it mounts in must be a
      bounded flex column (`src/puck/editor/ui/view/sidebar.tsx`). A happy-dom test cannot see it.
- [ ] Publish and open the page: bold, links, lists, extra paragraphs and the `hN` tag are all
      present, the heading scale follows the block's authored font size, and there is no editor
      wrapper, `data-puck-overlay-portal`, `contenteditable` or placeholder.
- [ ] A cleared block publishes nothing visible: zero height, no hint, no reserved line.

When the docs do not answer an internals question, read Puck's source at the installed version
rather than the bundled chunk. The clone lives at `.reference/puck` (v0.24.0, gitignored): grep it
there. `node_modules/@puckeditor/core/dist` is build output — read it only to confirm what the
installed bundle contains.

```
# once, if the clone is missing
git clone --depth 1 --branch v0.24.0 https://github.com/measuredco/puck .reference/puck
```
