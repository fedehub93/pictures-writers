# Post detail blocks: Post terms, Author box, Newsletter, and Text transform

**Status:** `ready-for-agent`

## Problem Statement

The Page template system lets an editor rebuild the legacy post detail in Puck, but three pieces of the legacy page cannot be recreated with the blocks that exist today.

- **Tags** are a list of links. The post detail template exposes only a comma-separated text token (`post.tagTitles`), so the author can show tag names as plain text but cannot render the linked badges the legacy post bottom shows, nor choose whether the list shows tags or categories.
- **The author box** is an entity with several fields per author (avatar, first and last name, biography) and a post can have several authors in editorial order. The token vocabulary is scalar: it can format an author name list, but cannot render the multi-author box the legacy post bottom shows.
- **The newsletter box** is a hardcoded client form bound to the double opt-in subscription flow: it validates an email, runs reCAPTCHA, posts to the `subscribe` server action, sends the confirmation email, emits `form.submitted` against the internal newsletter Form identity for Automations, sends the `newsletter_signup` GTM event, and never writes a FormSubmission. The existing Form block renders a dynamic Form and would change every one of those behaviours; its copy and look belong to the form designer, not to the Puck canvas. The author needs full freedom over the copy (the main copy authored as inline rich text like the Text and Heading blocks) and over the block's style without touching the subscription flow.
- **Uppercase text** is a recurring legacy treatment (the author box heading, widget labels). The shared Typography group has no text-transform control, so reproducing it requires writing code or accepting a different look.

A fresh Installation has the same problem: the newsletter automation identity already exists and works after migrations, but there is no block through which an editor can place the newsletter box in a template.

## Solution

Add three dedicated, parametric Puck blocks that render the viewed post's own data and the existing subscription flow, available only in the template palette for the `POST_DETAIL` page type:

- **Post terms** — a term list bound to the current post, with a taxonomy select (Tags, the default, and Categories), an optional plain-text label, an optional icon, and links that keep the legacy address shape. Chips render like the legacy widget; the block exposes the shared style and animation groups.
- **Author box** — every author of the current post in editorial order, reproducing the legacy look by default: the auto heading (singular or plural with an optional override), the avatar, the name and the biography, with toggles for avatar and biography and a layout choice (avatar left as in legacy, or avatar on top).
- **Newsletter** — the legacy newsletter box as a block: the same `subscribe` flow (double opt-in, confirmation email, contact interaction, `form.submitted` on the internal newsletter identity, no FormSubmission), with the editorial copy authored in one inline Tiptap field like the Text block (headings, paragraphs, lists, marks, links, highlights and dynamic tokens — the privacy note is an inline link in the document, not a hardcoded address), short sidebar fields for the form copy with the legacy defaults (email placeholder, button label, success message, error message), a submit-button variant choice, and a `formLocation` field for the GTM event (default `blog_post_bottom`; the event name and `form_type` stay fixed).

Extend the shared Typography group with a **Text transform** control (None / UPPERCASE / lowercase / capitalize) available on every block that already has Typography, stored in the canonical style tree and following the Breakpoint and Hover ladders like every other typography value. No inline Tiptap mark is added.

The legacy hardcoded post views and the legacy Widgets stay untouched as the fallback. No database migration, no new dynamic source, and no change to the subscription action are needed.

## User Stories

1. As an editor, I want a Post terms block in the post detail template palette, so that I can place the post's tag links wherever I design the page.
2. As an editor, I want the Post terms block to render the viewed post's tags, so that every post page shows its own tags without authoring per post.
3. As an editor, I want to choose the taxonomy for the Post terms block between Tags and Categories, so that the same block can list either taxonomy.
4. As an editor, I want an optional plain-text label on the Post terms block, so that the term list reads "Tags" or my own heading, and leaves it out when I clear it.
5. As an editor, I want an icon toggle on the Post terms block, so that the legacy tag icon can be shown or omitted.
6. As an editor, I want term links to point at the same address shape as the legacy widgets, so that existing links and navigation keep working.
7. As an editor, I want term chips to render through the design system's Badge, so that the Post terms block matches the legacy widget visually.
8. As an editor, I want the Post terms block to have the shared style and animation groups, so that I can style text, spacing, size, decoration and motion like any other block.
9. As a visitor, I want a post with no tags to render nothing for the Post terms block, so that no empty heading or empty list appears.
10. As an editor, I want the Post terms block in the canvas to preview the sample post's terms, so that I design against real content.
11. As an editor, I want the Post terms block in the canvas to keep a selectable marker when the term list is empty, so that I can still select, move or delete it.
12. As an editor, I want an Author box block in the post detail template palette, so that I can place the post's author box wherever I design the page.
13. As an editor, I want the Author box to render every author of the viewed post in the post's editorial author order, so that a multi-author post shows all its authors as the legacy box does.
14. As an editor, I want the Author box heading to read "Autore dell'articolo" for one author and "Autori dell'articolo" for several, so that the copy agrees with the count without me maintaining it.
15. As an editor, I want an optional heading override on the Author box, so that I can replace the automatic heading with my own text.
16. As an editor, I want toggles to show or hide the author avatar and biography, so that the box keeps only the parts my design needs.
17. As an editor, I want a layout choice between avatar on the left (the legacy default) and avatar on top, so that the box fits different templates.
18. As an editor, I want the Author box default look to reproduce the legacy box — uppercase heading, circular avatar frame, author name, biography — so that rebuilding the legacy page needs no restyling.
19. As an editor, I want an author without an avatar image to render without an empty frame, and an author without a biography to render without an empty paragraph, so that incomplete profiles stay tidy.
20. As a visitor, I want a post with no authors to render nothing for the Author box, so that no empty heading appears.
21. As an editor, I want the Author box in the canvas to preview the sample post's authors from the server snapshot, so that the canvas shows the real authors, avatars and biographies.
22. As an editor, I want the Author box in the canvas to keep a selectable marker when there are no authors, so that I can still select, move or delete it.
23. As an editor, I want a Newsletter block in the post detail template palette, so that I can place the newsletter box wherever I design the post page.
24. As an editor, I want the Newsletter block's main copy to be one inline rich-text field authored on the canvas exactly like the Text block, so that I write and format titles, paragraphs, lists, links, highlights and coloured text in one place.
25. As an editor, I want the Newsletter block's rich text to support dynamic tokens, so that the Installation's site name and contact email compose into the copy and resolve against the sample in the canvas.
26. As an editor, I want the privacy note to be written as part of the rich-text copy with an inline link, so that no privacy address is hardcoded in the block and each page can link its own policy.
27. As an editor, I want sidebar fields for the email placeholder, the submit button label, the success message and the error message, each with the legacy copy as its default, so that the form's short strings are editable without opening rich text.
28. As an editor, I want the error message default to keep naming the Installation's contact email through the settings source, so that the contact fallback keeps working on every page.
29. As an editor, I want a submit-button variant choice (default, secondary, outline, ghost) with the legacy primary look as the default, so that the button stays readable on any background I choose.
30. As an editor, I want the email input to keep the legacy design-system input look, so that the block stays consistent with the legacy form without a second set of style controls.
31. As an editor, I want the Newsletter block to have the shared style and animation groups, so that I style spacing, size, typography (including Text transform), decoration and motion like any other block.
32. As an editor, I want a `formLocation` field on the Newsletter block, defaulting to `blog_post_bottom`, so that the GTM event knows where the box sits while the legacy analytics value stays the default.
33. As an editor, I want the newsletter `newsletter_signup` event name and its `form_type` to stay fixed, so that existing GTM tags and reports keep matching.
34. As an editor, I want the newsletter submission to run the existing double opt-in flow unchanged — reCAPTCHA verification, contact creation, confirmation email with its token, the `user_subscribed` interaction on confirmation, and `form.submitted` on the internal newsletter Form identity — so that existing newsletter Automations and contacts keep working.
35. As an editor, I want the newsletter submission to keep writing no FormSubmission, so that Forms submissions stay free of lead-capture noise as today.
36. As an editor, I want the newsletter GTM event to fire only on a successful submission with the same payload shape as the legacy widget, so that analytics stays comparable.
37. As an editor, I want the newsletter form in the canvas to be inert while editing — no submission, no reCAPTCHA call — so that designing or previewing never subscribes anyone.
38. As an editor, I want the Newsletter block's canvas markup to match the published markup, so that what I see in the canvas is what visitors get.
39. As a visitor, I want the newsletter success and error panels to behave as the legacy widget does — success replaces the form, error offers a retry and the contact address — so that the experience is unchanged.
40. As a visitor, I want the newsletter submit button disabled while the email is invalid or a submission is pending, so that double submissions cannot happen.
41. As a site owner, I want a fresh Installation to get the working newsletter Automations with the new block, because the internal newsletter Form identity is seeded by migrations and the block emits against the same identity, so that no setup is required beyond configuring the mail Integration.
42. As an editor, I want a Text transform control in the shared Typography group offering None, UPPERCASE, lowercase and capitalize, so that I can reproduce uppercase headings and labels without code.
43. As an editor, I want Text transform to follow the Breakpoint ladder and the Hover state like the other Typography values, so that it behaves consistently with the rest of the group.
44. As an editor, I want Text transform to be a presentational transform, so that the stored text stays as typed and the resolved dynamic tokens are transformed in place at render.
45. As an editor, I want Text transform to inherit from a parent block through the block's own typography ladder until a child authors its own, so that setting uppercase on a Container uppercases its text children like the other inherited typography values.
46. As an editor, I want the existing blocks that carry Typography — Heading, Text, Button, Container, collections and the new blocks — to gain Text transform with no change to their stored documents, so that publishing this feature alters no existing page.
47. As a maintainer, I want the three blocks to appear only in the post detail template palette, so that blocks that need a post context cannot be dropped on plain pages, other template types, or Site regions.
48. As a maintainer, I want the post context to travel through Puck metadata from the public template render and from the builder's sample snapshot, so that both paths read the same data and neither block queries from the browser.
49. As a maintainer, I want a malformed or absent post context to degrade to empty rendering publicly and a selectable marker in the canvas, so that the page never throws.
50. As a maintainer, I want the legacy hardcoded post view and legacy Widgets untouched, so that installations without a template keep rendering exactly as today.
51. As a maintainer, I want the decision that the newsletter stays a dedicated block over the subscription action rather than a dynamic Form recorded in an ADR and in the glossary, so that a future reader understands why it does not use the Form block.
52. As a maintainer, I want hostile post content (tag titles, author names, biographies, rich-text copy) to stay inert and escaped on both canvas and public paths, so that no entity field can inject markup.
53. As a returning author, I want existing template and page documents to keep rendering and saving with no migration, so that the new fields and blocks are additive.
54. As a developer, I want the newsletter form's client behaviour to live in one shared component parameterised by copy, variant and location, so that the legacy widget and the new block cannot drift.
55. As a developer, I want no new dynamic source, no Prisma migration and no change to the subscription server action, so that the feature adds no backend surface.

## Implementation Decisions

### Blocks and palette

- Three new Puck blocks join the shared editor component registry and the public render config: **Post terms**, **Author box** and **Newsletter**. Each is `inline`, attaches its drag ref to its single block root, and carries the shared style groups (Layout display-only, Size, Spacing, Typography, Decoration) followed by Animation, exactly like the sibling template blocks. The block root carries the CSS ID from Layout and normalizes it as every block does.
- Palette membership: all three appear **only** in the template palette for the `POST_DETAIL` page type, grouped in the template palette's `dynamic` category alongside the other template-only and entity blocks. They are absent from the page palette, from the header/footer Site region palettes and from the `PRODUCT_DETAIL` and archive template palettes. They are registered in the shared component registry so the template editor builds its restricted palette from it, and in the public render config so a published template can render them.
- Every block exports default props (used by the editor canvas and merged on the public render path, like every other block) and declares no `slots`.

### Post context in Puck metadata

- A post context joins the template metadata bag next to the existing body, gallery, category and widget context. It carries:
  - the post's tags as ordered `{ title, slug }` entries;
  - the post's categories as ordered `{ title, slug }` entries in the post's editorial category order;
  - the post's authors in editorial author order (`sort` ascending) with `firstName`, `lastName`, `bio` and `imageUrl`.
- The public template render populates the context from the viewed post; the builder's sample snapshot populates it from the sample post, so the canvas follows the `?sample=` selection. Neither block queries inside render.
- The context is read defensively: a missing, partial or malformed payload yields an empty list for the affected part, and the block renders its empty state rather than throwing. This mirrors how the existing template context readers validate the metadata bag.
- No dynamic source and no token is added for these lists: the token vocabulary stays scalar, the blocks are the way to render lists and author entities.

### Post terms

- Fields: a taxonomy select with `Tags` (default) and `Categories`; a plain-text `label` whose empty value hides the label (default text "Tags"); a show-icon toggle (default on) that renders the legacy tag icon before the label.
- Render: reads the term list for the chosen taxonomy from the post context; renders the label row (icon + label) when the label is non-empty and the chips as linked badges pointing at the legacy address shape `/blog/<slug>`, matching the legacy widget's markup semantics. Renders nothing publicly when the chosen list is empty; in the canvas keeps a selectable marker in that case.
- Layout and styling: a single block root wrapping the label row and the chip list; shared typography, spacing, size, decoration and animation apply from the root.

### Author box

- Fields: an optional plain-text `label` override (empty = automatic legacy heading, singular "Autore dell'articolo" / plural "Autori dell'articolo" driven by the author count); toggles `showAvatar` (default on) and `showBio` (default on); a `layout` select between `avatar left` (default, legacy) and `avatar top`.
- Render: every author in the context in editorial order, each rendered with the legacy structure and default look — heading once above the list, per author the circular avatar frame (the legacy `next/image` sizing and quality, grayscale, bordered, rounded), the author name and the biography. An author without an avatar image omits the frame; an author without a biography omits the paragraph. Renders nothing publicly when there are no authors; in the canvas keeps a selectable marker in that case.
- Social links are not part of this block: the user model stores no social URLs and the legacy callers never supplied them, so there is no data to render. The decision is recorded so a future profile field can add socials deliberately.
- The default block look reproduces the legacy box (including its uppercase heading); the shared Typography group and Text transform let the author restyle it.

### Newsletter

- **Flow unchanged.** The block submits through the existing subscription server action. It never calls the dynamic Form submission path, never writes a FormSubmission, and emits `form.submitted` against the internal newsletter Form identity with the contact id as the idempotency key, exactly as the legacy widget does. The internal "Newsletter (interno)" Form row stays as it is (seeded by the existing data migration on every Installation); the block adds no migration and no seed. The confirmation-request flow (double opt-in, confirmation email with token, `subscription.confirmed` and the `user_subscribed` interaction on confirmation) is untouched.
- **One shared client form.** The client-side newsletter form behaviour — schema validation, reCAPTCHA v3 with the existing `subscribe_newsletter` action, pending/verifying state, pending and error/success panels, success GTM event — is extracted into one shared component parameterised by copy, button variant, location and (optionally) an editing flag. The legacy widget delegates to it with its legacy copy and `blog_post_bottom` location and renders the same markup as before; the new block passes its authored props. The two cannot drift.
- **Copy.** One inline rich-text field (`content`, the Text descriptor) is authored on the canvas with the inline text-editing behaviour shared by Heading and Text: Puck mounts the editor on the block root, the text-editing gate locks the block until double click / Enter / the action-bar button, and the published page emits clean root-owned HTML through the public rich-text transform. It allows paragraphs, headings, lists, bold, italic, underline, inline links, text colour, highlight and dynamic tokens. Its empty state shows the shared placeholder. In the canvas the field is the block's single inline content field, so the text-editing gate applies to the block without any block-name registration.
- **Sidebar fields.** A "Form copy" group of plain-text fields with defaults reproducing the legacy Italian copy: `emailPlaceholder`, `buttonLabel`, `successMessage`, `errorMessage`. Where the legacy copy interpolated the Installation identity, the default composes the settings dynamic sources (site name, contact email) so the copy resolves on the canvas against the sample sources and on the public page against the settings sources. The pending labels stay fixed constants.
- **Button and input.** `buttonVariant` offers `default` (the legacy primary look, the default value), `secondary`, `outline` and `ghost`, mapped to the design-system button variants; the email input keeps the legacy design-system input look. The success and error panels keep the legacy structure (success replaces the form; error shows retry and the contact line).
- **Analytics.** The block stores `formLocation` (plain text, default `blog_post_bottom`). The success event keeps `event: "newsletter_signup"` and `form_type: "newsletter"` fixed, and sends `form_location` from the field, `page_path` and `page_title` from the browser document, and `email_domain` from the submitted address — the same payload shape as legacy.
- **Editing.** While `puck.isEditing` the form is inert: submitting does not call the server action and does not request a reCAPTCHA token; the markup is unchanged. In the canvas the text-editing lock covers the form controls until the editor is armed for text editing, consistent with the other text blocks.
- **Fields and styles.** `styles` uses the shared groups (Layout display-only, Size, Spacing, Typography, Decoration) and `animation`. The root carries the CSS ID, style variables and animation class.
- **Not a dynamic Form.** The Form block and the form designer are not modified. Making the newsletter a real dynamic Form remains a possible future effort; because the internal Form identity is already stable, that migration would reuse the same id so published Automations would stay attached — only rendering would change. The trade-off is recorded in an ADR (hard to reverse, surprising without context, real alternative) and the block terms are added to the glossary.

### Text transform

- `TypographyProps` gains an optional `textTransform` whose stored values are the CSS keywords `uppercase`, `lowercase`, `capitalize`; absence means inherit. It lives in the canonical style tree under `styles.base.typography` per Breakpoint and under `styles.states.hover.typography`, like every other typography property.
- The Typography panel gains a **Text transform** control (a select or segmented control offering None, UPPERCASE, lowercase, capitalize) with the shared property header and reset affordance. Choosing None (or reset) removes the property. The control follows the selected Breakpoint and state exactly like the other controls in the group.
- Variable emission: the typography variable collector emits `--tt-<breakpoint>` for the base state and `--tt-<state>-<breakpoint>` for a state, using the same suffixing and state infix as font size and colour. No variable is emitted when nothing is authored.
- Stylesheet ladder: the typographic root class reads `text-transform: var(--tt-… )` in the base rule, the tablet/mobile media queries with the same fallback chain as the other typography properties, and the hover state rules with the state-first fallback. Because the variables reset to `initial`, an unauthored value resolves per the inherited property semantics, so a value authored on a Container reaches child text blocks that author nothing of their own, matching how colour and the other inherited typography values behave. `text-transform` is not added to the transition list (it is not an animatable property).
- Scope: every block that opts into the Typography group gains the control automatically (Heading, Text, Button, Container, collection blocks, the new post detail blocks, region text blocks). The Brand block's hardcoded uppercase class is not touched. No change to rich-text schemas, stored content or the public rich-text transform: tokens inside content are transformed at render like any other text. No inline Tiptap mark and no toolbar button are added.

### Compatibility and documentation

- Additive only: no Prisma migration, no schema change, no new dynamic source, no change to the subscription server action, no change to the legacy hardcoded post views, legacy Widgets, legacy post bottom or the internal newsletter Form row.
- Documentation: the canvas guide's template block notes gain the three blocks (context source, canvas marker, editing behaviour); an ADR records the newsletter decision; the glossary defines the three block terms and the Text transform term.

## Testing Decisions

A good test here asserts external behaviour only: the markup and computed style a block renders in the editor and on the public path, the stored props a panel control writes, the rendered page of a templated post, and the analytics payload of a form submission. Tests never assert private helper shapes, internal component structure or module wiring.

No new test seam is needed; the feature extends four existing seams:

1. **Template route and editor-page seam (highest).** Extend the template route integration suite and the template editor page suite, following the prior art of the existing "Widget sidebar block on templated pages" route tests and the sample-context editor-page tests.
   - A `POST_DETAIL` template containing Post terms, Author box and Newsletter rendered for a real post with several authors and tags shows the tag links, every author in editorial order with avatar and biography, the singular/plural heading, and the newsletter copy and form. Choosing the Categories taxonomy lists the post's categories.
   - The same template renders nothing for a block whose list is empty (post with no tags, post with no authors).
   - Hostile entity content in tag titles, author names or biographies stays escaped on the rendered page, in the same style as the existing hostile-input route suite.
   - The editor page's Puck metadata for a `POST_DETAIL` template carries the sample post's tags, categories and authors, including the sample switch (`?sample=`) behaviour; a non-post template carries none.
2. **Puck block seam.** New block test suites following the widget-sidebar, text-block and button-block suites:
   - palette membership: each block is offered in the `POST_DETAIL` template palette only and absent from the page palette, the region palettes and the other template palettes;
   - field descriptors and defaults, and editor vs public markup parity through the existing render-pipeline comparison;
   - empty-context rendering: nothing publicly, selectable marker in the canvas; malformed metadata degrades to the same;
   - Post terms: taxonomy switch selects the right list, empty label hides the row, icon toggle, legacy link addresses;
   - Author box: multiple authors in order, toggles hide avatar/bio, missing avatar/bio omitted, layout switch, auto heading singular/plural and override;
   - Newsletter: inline rich-text copy publishes clean HTML (same expectations as the Text block's public render), sidebar defaults reproduce the legacy copy, token-bearing defaults resolve in the template preview, `buttonVariant` classes, `formLocation` in the GTM payload with the fixed event name and `form_type` (mock the GTM wrapper and the subscription action), success/error panel behaviour, submit inert while editing, and the legacy widget still rendering the legacy copy and `blog_post_bottom` through the shared component.
3. **Typography style and stylesheet seam.** Extend the existing typography field and stylesheet-ladder suites, following the line-height and hover tests' prior art:
   - the panel control writes `textTransform` into the base or hover typography values at the current Breakpoint and reset removes it;
   - the stylesheet ladder emits the `text-transform` rules for base, tablet, mobile and hover with the `--tt` variables in the same fallback shape as the other typography properties;
   - the render path emits no `--tt` variable when nothing is authored, and emits the authored variable on the block root in both editor and public configs;
   - a child block with no authored transform inherits an ancestor's transform.
4. **Subscription flow seam (unchanged).** The existing newsletter automation emit test remains the guard that the submission path emits `form.submitted` against `built-in-form-newsletter`, writes no FormSubmission, keeps the double opt-in semantics and is idempotent. No new server seam is introduced.

## Out of Scope

- The newsletter as a dynamic Form, the form designer's newsletter action, or changing the Form block's styling surface.
- Showing the Newsletter block on plain pages, other template page types, or Site regions (header/footer).
- Social links in the Author box (no profile fields exist to populate them) and a custom/fixed author source (Elementor-style "custom author").
- Repeater/loop dynamic values, list sources or new tokens in the dynamic-value grammar.
- Replacing or retiring the legacy Widget model, the legacy post bottom widgets, the legacy sidebar or the legacy hardcoded views.
- Removing or hiding the internal "Newsletter (interno)" Form row from the Forms admin list.
- An inline Tiptap uppercase mark or toolbar button, and per-word text transform.
- Additional newsletter fields (name, consent checkbox), configurable pending labels, or a configurable event name/`form_type`.
- Pagination/filtering of the term list, tag archive page type, or author public pages.
- Changing the Brand block's hardcoded uppercase class.

## Further Notes

- **Fresh Installations already work.** The internal newsletter Form identity is created by a data migration that runs with `prisma migrate deploy` on every Installation (image build, release start and source builds), so a new Installation lists "Newsletter (interno)" in the `form.submitted` trigger picker and the new block starts Automations with no extra seed. The legacy ebook shadow row was removed by a later migration; the lifecycle of these identities is kept in sync by migrations.
- **The internal Form row is inert by design.** It is intentionally listed in the Forms trigger picker, carries no fields and renders nowhere; any fields edited into it from the admin are not read by anything. The dashboard trend form picker already excludes it.
- **Author socials.** The legacy author box component accepts optional twitter/linkedin URLs, but the user model has no such columns and no caller passes them, so the legacy box never renders social icons today. The new Author box omits socials until a user profile field exists.
- **Newsletter copy parity and tokens.** The editorial copy owns the title, body, list and privacy note with its inline link (the legacy iubenda URL is not carried into the block). The short sidebar fields keep legacy defaults, and the Installation-dependent parts of the legacy copy are expressed with the settings dynamic sources so the canvas and the public page resolve the same text.
- **Legacy analytics.** The default `formLocation` keeps `blog_post_bottom` so the recreated legacy position continues to send the same event payload; moving the block in a template lets the author label the new placement without a code change.
- **Text transform inherits through the existing variable reset** rather than a new inheritance mechanism: the stylesheet's `initial` variable reset is what makes an unauthored value behave as inherited for inherited properties like `text-transform`.
- **Glossary and ADR.** The implementation records the three block terms and Text transform in the project glossary and adds an ADR for "Newsletter is a dedicated block over the subscription action, not a dynamic Form", with the migration path (reuse the same internal Form id if it ever becomes a dynamic Form).
