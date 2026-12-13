# An editable Home, chosen by the Installation

Status: ready-for-agent

## Problem Statement

The public Home is still a stack of hard-coded React sections: hero copy, service cards, latest articles, reviews and the contact form all live in source. A new Installation therefore inherits another customer's content, imagery and brand, and the first Installation cannot finish removing the brand from the code because removing those sections would leave `/` broken.

The 11-brand-out-of-code ticket is blocked by this. It cannot remove the legacy Home or its public images until the Installation has an editorial Home that it can edit, publish and verify first. A fresh Installation also needs a Home from its first request, but it must not inherit the first customer's copy.

The page builder already renders published Pages at their slug. What is missing is the concept of a Home: a normal Page that the Installation serves at `/`, with the same versioning, drafting and publishing rules as every other Page, plus the lifecycle protections a front page needs.

## Solution

Make the Home a normal Page, edited with Puck and chosen by the Installation. The Installation records which Page is its Home; `/` resolves that Page's live version. The Home keeps its revisions, can be edited in draft, and is published like any other Page, but it cannot be deleted or unpublished.

On a new Installation, Bootstrap creates a neutral, published Home with a small starter composition. On the first Installation, the current Home remains the fallback while the administrator recreates the Home with the new blocks, publishes it, verifies it and then assigns it as the Home. Only after that does the brand-removal ticket remove the legacy Home and its assets.

The Home needs two dynamic collection blocks that preserve today's behaviour without hard-coding their layout into a section: latest posts and published reviews. Both are collection-only blocks that the author surrounds with containers, headings and text. A new authoring capability adds a CSS ID to every block's Layout field, so the author can keep internal anchors such as the hero's link to the reviews.

## User Stories

1. As an operator, I want a new Installation to start with a published, neutral Home, so that `/` is never empty and never shows another customer's brand.
2. As an administrator, I want the Home to be a normal Page, so that I can edit it with the same Puck builder I already use for other pages.
3. As an administrator, I want the Home to keep draft and live revisions, so that I can prepare a new version without changing the public front page immediately.
4. As an administrator, I want to publish the Home like any other Page, so that the editor does not introduce a separate publishing model.
5. As an administrator, I want the Home to appear in the Pages list, so that I do not have to remember a hidden or reserved route to find it.
6. As an administrator, I want the Home row to carry a clear Home marker, so that I can recognise it among other Pages.
7. As an administrator, I want the Home's internal slug to be read-only, so that I cannot create a second public URL for the same content by mistake.
8. As an administrator, I want the Home to be served only at `/`, so that `/home/` is not a duplicate of the front page.
9. As an administrator, I want the Home to be protected from deletion, so that I cannot break the public site through the Pages list.
10. As an administrator, I want the Home to be protected from unpublishing, so that a normal editorial action cannot remove the whole front page.
11. As an administrator, I want the protections enforced by the server as well as hidden in the interface, so that a direct request cannot bypass them.
12. As an administrator, I want to assign a published Page as the Home once, so that the first Installation can adopt the new Home when it is ready.
13. As an administrator, I want the assignment action to appear only while the Installation has no Home, so that the current scope stays simple and cannot silently replace the front page.
14. As an administrator, I want assigning the Home to require publish authority, so that the action is gated like another public publishing decision.
15. As an administrator, I want the assignment to fail with a clear message when the Page is not published, so that the Home can never point at content the public cannot see.
16. As an administrator, I want the assignment to fail with a clear message when another Page already uses the internal Home slug, so that the stable identity is not corrupted.
17. As an administrator, I want the Home's title to remain editable, so that the editorial name is not frozen just because the slug is.
18. As a visitor, I want `/` to render the Home Page's live Puck document, so that the Installation's front page is its own editorial content.
19. As a visitor, I want the Home to use the same header and footer Site regions as every other Page, so that the site layout remains consistent.
20. As a visitor, I want a missing or unpublished Home to fall back to a complete page instead of a 404, so that a data problem does not take the whole site down.
21. As an operator of the first Installation, I want the existing Home to remain the fallback until the new Home is assigned, so that the new feature can ship before the brand is removed.
22. As a search engine, I want the Home's canonical URL to be `/`, so that the internal slug never competes with the front page.
23. As a search engine, I want the Home's title and description to come from the Home Page's SEO fields, with the Installation metadata as fallback, so that the Home's editor is meaningful.
24. As a search engine, I want the sitemap to list `/` once and never list the Home's internal slug, so that the sitemap describes the URLs the site actually serves.
25. As a visitor, I want internal links that point to the Home Page to resolve to `/`, so that moving the Home's content does not produce `/home/` links.
26. As an administrator, I want the Home Page's internal slug excluded from the normal page route, so that the only public Home URL is `/`.
27. As an administrator, I want `LatestPosts` to show only live published posts, so that drafts never appear on the front page.
28. As an administrator, I want `LatestPosts` to let me choose how many posts to show, so that I can fit the block to the section.
29. As an administrator, I want `LatestPosts` to filter by one blog category when I choose, so that the block works on topical sections as well as the Home.
30. As an administrator, I want `LatestPosts` to toggle the image, date, authors and categories, so that the card density is appropriate without a custom block.
31. As an administrator, I want `LatestPosts` to use the standard Layout, Size, Spacing, Typography and Decoration fields, so that I can set columns and spacing like any other block.
32. As an administrator, I want `Reviews` to show only published reviews, so that unmoderated content never reaches the site.
33. As an administrator, I want `Reviews` to let me choose how many reviews to show and how many columns to use, so that the section fits the page.
34. As an administrator, I want `Reviews` to toggle stars, dates and verified-purchase badges, so that the card shows only the evidence I want.
35. As an administrator, I want `Reviews` to support truncated cards with a “read more” dialog, so that long reviews do not stretch the section.
36. As an administrator, I want both collection blocks to render a clean empty state, so that a new site does not show broken sections when it has no posts or reviews yet.
37. As an administrator, I want to see real latest posts and reviews in the builder canvas, so that the preview reflects the content the visitor will see.
38. As an administrator, I want the builder preview to be a server snapshot, so that opening the builder does not add browser fetches or a second public data API.
39. As an administrator, I want `LatestPosts` and `Reviews` in a dedicated Dynamic category, so that the palette does not mix collection blocks with layout, typography and action blocks.
40. As an administrator, I want both blocks available on every Page, so that I can reuse them outside the Home.
41. As an administrator, I want a CSS ID control at the bottom of the Layout field, separated from the visual controls, so that any block can become an internal link destination.
42. As an administrator, I want the CSS ID to be one value for the block rather than a value per breakpoint, so that responsiveness never changes the element's identity.
43. As an administrator, I want the CSS ID available on every block that already exposes Layout, except the document Root, so that leaf blocks and containers behave consistently.
44. As an administrator, I want to reset a CSS ID with the same control as the other fields, so that the authoring model stays uniform.
45. As an administrator, I want the CSS ID normalized to a safe, lowercase fragment, so that a link such as `#testimonials` works without escaping.
46. As an administrator, I want duplicate CSS IDs in the same document to be rejected at save time, so that internal links always have one unambiguous destination.
47. As a visitor, I want a block with a CSS ID to render that ID on its actual root element, so that the browser scrolls to the block the author targeted.
48. As a maintainer, I want existing Puck documents without a CSS ID to keep rendering unchanged, so that the new field is additive.
49. As an operator, I want publishing the Home to refresh `/`, so that the new front page is visible without waiting for the ISR backstop.
50. As an operator, I want assigning the Home to refresh `/`, so that the switch is visible immediately.
51. As an operator, I want post and review changes to refresh every Page that can contain their dynamic blocks, so that collections do not go stale on pages other than `/`.
52. As an operator, I want the first-run Bootstrap to create the Home, publish it and assign it in the same transaction, so that a half-initialized Installation cannot expose an empty Home.
53. As an operator, I want the first-run flow to keep its existing one-time guarantee, so that creating the starter Home cannot be repeated after the administrator exists.
54. As a developer, I want no new content model, so that the Home reuses PageRoot, PageVersion and the existing Page lifecycle.
55. As a developer, I want no new public API for dynamic blocks, so that their data stays server-rendered and follows the existing public-page caching model.
56. As a developer, I want the route, sitemap and SmartLink rules to share one Home concept, so that the front page cannot be public at two URLs.
57. As a developer, I want the CSS ID carried by the Layout value rather than a second field, so that every block gets it without duplicating field wiring.
58. As a quality owner, I want the feature covered through the existing server, Puck and browser seams, so that no second test harness is introduced.
59. As a maintainer, I want an ADR recording why the Home is a Page referenced by Installation settings, so that a future reader does not replace it with a reserved slug or a new model.
60. As a maintainer, I want the first-Installation sequence documented, so that the brand-removal ticket cannot merge before the Home replacement is live and verified.

## Implementation Decisions

### Home identity and persistence

- The Home is a normal Page: a `PageRoot` with its normal `PageVersion` revisions. No new content model and no `HOMEPAGE` page type are introduced.
- Installation settings gain an optional, unique reference to the Home `PageRoot`. The reference is `onDelete: Restrict`, so the database refuses to delete the Page while it is the Home.
- The reference is nullable. A null reference means the Installation has not adopted an editorial Home yet; this is the state of the first Installation until the administrator assigns one.
- The migration is additive: a new nullable column and its foreign key. Existing rows stay null and keep rendering the legacy fallback.
- The internal slug of the Home is `home` and is read-only. Assignment writes it as part of the operation; a conflict with another root rejects the assignment instead of renaming content silently.
- The Home's title remains editable; only the slug is locked.
- The Home cannot be replaced through the interface in this scope. The schema can support replacing it later, but no action exists until a separate decision enables it.

### Assignment and lifecycle

- A “Set as Home” action appears on a Page row only while the Installation has no Home and the Page is already published.
- The action is gated by the existing publish authority for Pages; no new permission area is introduced.
- The server validates, in one transaction, that no Home exists, the target root has a live version, and the internal slug is available; then it records the reference and sets the slug.
- The server refuses to delete the Home, including when the request bypasses the interface.
- The server refuses to unpublish the Home, including when the request bypasses the interface.
- The Home remains editable like any Page. Editing the live revision forks a normal `CHANGED` revision; the public site keeps the live Home until the new revision is published.
- The Pages list shows a Home marker and suppresses or disables delete and unpublish actions for the Home.
- The Page details screen shows the Home slug in read-only form with a clear note that the Page is served at `/`.

### Public resolution and routing

- `/` resolves the Installation's Home reference to the Page root, then reads its live version. A null reference or a missing live version is a fallback state, never a 404.
- While the legacy Home exists, the fallback is the current Home. The brand-removal ticket replaces that fallback with the neutral one when it deletes the legacy content; this feature must leave the fallback seam explicit rather than deleting the current Home early.
- A fresh Installation never relies on the fallback after Bootstrap: Bootstrap creates and assigns its neutral Home.
- The Home is served only at `/`. The normal page route must exclude the root referenced as the Home, so its internal slug does not produce a second public URL.
- The Home is excluded from the published-Page sitemap entries. The fixed `/` entry remains the only Home URL.
- A SmartLink that targets the Home Page resolves to `/`, not to the internal slug.
- The Home's metadata is built from the live Home version's SEO: title, description and related metadata override the Installation-level head metadata when present. The canonical URL is always `${siteUrl}/`.
- Structured data remains owned by the public layout; this feature does not duplicate it inside the Page.
- `/` keeps the public-page ISR and layout-scoped revalidation model. No new caching layer is introduced.

### Revalidation

- Publishing the Home revalidates `/` with the layout scope.
- Assigning the Home revalidates `/` with the layout scope.
- Post publication and unpublish refresh not only `/` but every public Page route that can contain `LatestPosts`, because the block is available on all Pages.
- Review changes refresh every public Page route that can contain `Reviews`, because the block is available on all Pages.
- The implementation uses the existing route-level revalidation helper and route patterns; it does not introduce tag-based caching for these blocks.
- The 24-hour ISR backstop remains the safety net, not the source of freshness.

### First run and the first Installation

- Bootstrap creates a published Home with a neutral starter document and assigns it in the same transaction that creates the administrator and records the Installation identity.
- The starter Home is intentionally minimal: a heading and a text block, with no latest posts, reviews or form. A new database has none of those, and showing empty dynamic sections would read as a broken site.
- The starter title is “Home”, the slug is `home`, and the content uses no customer brand or imagery.
- Bootstrap keeps its existing one-time refusal rule: if the active administrator exists, the whole flow, including Home creation, is refused.
- Bootstrap revalidation continues to refresh the neutral build-time `/` with the layout scope after the Home has been created.
- On the first Installation, the administrator creates a Page, composes it with the new blocks, publishes it, verifies it, and only then sets it as Home. No migration or script carries the customer's Home content into the repository.
- The brand-removal work must not merge until that Home is live and verified. This feature is the dependency that unblocks it.

### Dynamic collection blocks

- `LatestPosts` and `Reviews` are two separate blocks, not one generic collection block.
- Both are collection-only: they render the repeated items and the interaction those items need. Title, introduction, background, spacing and surrounding buttons are composed with Container, Heading, Text and Button.
- Both use the standard Layout, Size, Spacing, Typography and Decoration field set where relevant, so columns and block spacing are authored like every other block.
- Both join a new `Dynamic` palette category. They are available on every Page, not only the Home.
- `LatestPosts` reads only live published posts, ordered newest first, and supports a limit, an optional single blog-category filter, and toggles for image, date, authors and categories.
- `Reviews` reads only published reviews, ordered newest first, and supports a limit, stars, date, verified-purchase display, and truncated cards with a “read more” dialog.
- Empty collections render nothing in the public output. No apology copy or broken empty card is emitted.
- The builder previews both blocks with a server snapshot of the same public data, passed through the editor metadata. The public render still queries on the server; the browser never fetches collection data.
- The blocks reuse the existing public query and card/dialog primitives where they fit, rather than duplicating review or post presentation logic.

### CSS ID in the Layout field

- The CSS ID is a non-responsive value carried by the Layout field. It is stored beside the desktop/tablet/mobile entries, never inside one of them.
- The Layout field gains one “CSS ID” control at the bottom of its panel, after the visual controls, separated from them by the shared shadcn Separator.
- The control has the normal reset affordance and a short helper showing the resulting fragment. It does not carry explanatory prose about responsiveness.
- The CSS ID is available on every block that exposes Layout, including display-only leaf blocks. The document Root excludes it.
- The value is normalized to a lowercase fragment: the leading `#` is removed, accepted characters are letters, digits and hyphens, the first character must be a letter, empty means absent, and the value is capped at a practical length.
- The ID is applied to the block's actual root element in both the canvas and the published page, preserving the one-element-tree contract.
- An absent CSS ID emits no attribute. Existing documents keep their current markup.
- Duplicate CSS IDs in one Page version or one Site region version are rejected when the document is saved. Uniqueness is per document; header and footer are separate documents from the Page.
- The public render must re-normalize or safely ignore malformed stored values so hand-edited or legacy documents cannot emit an invalid ID.

### Admin surfaces

- The Pages list gains a Home marker derived from the Installation reference, not from the slug.
- The “Set as Home” action is visible only when it can succeed: no Home exists and the Page is published.
- Delete and unpublish are unavailable for the Home in the interface and refused on the server.
- The Page details screen makes the special public URL clear without exposing a second editable slug.
- No new permission area is introduced. Page editing and publishing continue to use the existing page permissions.

### Documentation and dependencies

- A new ADR records the decision that the Home is a Page referenced by Installation settings, the alternatives rejected (reserved slug, flag on `PageRoot`, new model), and the consequences for the first Installation and lifecycle.
- The ADR is numbered next in sequence and added to the ADR index.
- This feature is a blocker for the brand-removal ticket. That ticket may remove the legacy Home and its public assets only after the first Installation has an assigned, published and verified Home.
- The contact form is not changed by this feature. Whether the Home reuses the existing dynamic “Contatti” form or a new one is a visual prototype decision for implementation, not a structural decision in this spec.

## Testing Decisions

A good test asserts externally observable behaviour: a row written or refused, a public resolution result, a rendered ID, a metadata value, a sitemap entry, a save rejection, or an editor control that performs its promised action. Tests do not assert private call order or copy the implementation into the assertion.

### Server seam

Use the existing test database and the existing route/server-function tests.

Cover:

- Bootstrap creates a published neutral Home, assigns it, and revalidates `/` with the layout scope.
- A second Bootstrap attempt creates no second Home and changes no assignment.
- A published Page can become the Home when none exists; the operation writes the reference and the internal slug.
- The assignment is refused for an unpublished Page.
- The assignment is refused when a Home already exists.
- The assignment is refused when another root already owns the Home slug.
- The Home cannot be deleted.
- The Home cannot be unpublished.
- The Home can be edited in draft; publishing the Home promotes the new revision without changing the public URL.
- `/` resolves the live Home; a null reference and a missing live version both resolve to the fallback state.
- The normal page route does not serve the Home at its internal slug.
- Home metadata uses the Page SEO and the `/` canonical.
- The sitemap lists `/` once and omits the Home root from Page entries.
- A SmartLink to the Home root resolves to `/`.
- Publishing the Home and assigning the Home both invoke the Home revalidation.
- Post publication invalidates the Page routes that can contain `LatestPosts`.
- Review changes invalidate the Page routes that can contain `Reviews`.
- Duplicate CSS IDs are refused on Page save and on Site region save.

Prior art: the Bootstrap route test, the Page server tests for create/save/publish/delete, the sitemap tests and the Site region save tests.

### Puck seam

Use the existing render-pipeline, block and field tests.

Cover:

- Every block that exposes Layout emits its CSS ID on the block root; a block without one emits no ID.
- The document Root does not expose the CSS ID control.
- The CSS ID value is not stored per breakpoint and does not change when the canvas viewport changes.
- The field normalizes input, resets cleanly and sits after the Separator at the bottom of the panel.
- Existing documents without a CSS ID render unchanged.
- `LatestPosts` renders live posts in the requested limit, filters by category and honours its metadata toggles.
- `LatestPosts` ignores drafts and empty categories.
- `Reviews` renders published reviews in the requested limit and honours its display and truncation options.
- Both blocks render nothing when their collection is empty.
- The builder preview uses the metadata snapshot and the public render uses the server query, with the same item presentation.
- The new Dynamic category contains exactly the new collection blocks.
- Canvas and public render produce the same block root and markup for the new blocks and for a CSS ID.

Prior art: the render-pipeline parity tests, the Container/Layout field tests, the block UI tests and the section rendering tests.

### Browser probe

Use the existing agent environment and builder probe for the interactions that happy-dom cannot prove:

- The CSS ID control appears at the bottom of the Layout panel, below the Separator.
- The preview shows real latest posts and reviews.
- The “Set as Home” action is visible only in the eligible state and completes.
- The Home row marker appears after assignment.
- Delete and unpublish are unavailable for the Home.

These are manual checks, not a new CI harness.

### Verification before landing

Run the project’s standard checks: lint, typecheck, the full test suite, the production build against the agent database, and the documentation citation check when documentation or paths change.

## Out of Scope

- Replacing an already-assigned Home through the interface.
- A page-settings selector for the Home, a WordPress-style “choose any page” screen, or multiple Home candidates.
- Automatic import or migration of the first Installation's current Home content.
- Removal of the legacy Home component, its hard-coded copy or its public images. That remains the brand-removal ticket.
- The final neutral fallback document after the legacy Home is removed. This feature exposes the fallback seam; the removal ticket replaces the fallback content.
- Changing the contact form, its notification type, or its use of the Forms module. That is a prototype decision during implementation.
- Product-specific review filters, review moderation changes, or new review statuses.
- A generic collection engine, item-template slots or additional collection sources.
- A CSS class field, arbitrary CSS, inline styles, or any authoring escape hatch beyond the CSS ID.
- Cross-document CSS ID uniqueness between Page, Header and Footer.
- A new HTTP end-to-end test harness or a mock Prisma layer.
- New page scheduling behaviour for the Home.
- Multi-replica cache changes or a new cache handler.
- Localisation of the neutral starter Home; the platform's existing language and fallback rules apply.

## Further Notes

- The first Installation's Home currently uses three public images. Recreating the Home manually means uploading those images to the media library and referencing them from the Puck document before the brand-removal ticket deletes the public originals.
- The old Home's latest-articles and reviews sections are the reason the two dynamic blocks exist. Hero, service cards and editorial sections are ordinary compositions of Container, Heading, Text, Image and Button; they do not need bespoke blocks.
- The Home's reviews anchor (`#testimonials` in the current page) is now an authoring responsibility through the CSS ID field. The spec does not hard-code the anchor into the Reviews block.
- The Home reference is deliberately a Installation setting rather than a Page property: the Page remains a general editorial object, and the role of being the front page can move later without changing the Page model.
- The fallback period is intentional. A production deploy of this feature must not change the current Home; the visible switch happens only when the administrator assigns the new Home. This is what lets the brand-removal ticket follow safely.
- The continuation of `/` through a Page also removes the old coupling where publishing any post revalidated a hard-coded home component. The revalidation rules should follow the blocks, not the component names.
- The CSS ID is intentionally not responsive and not a style variable. Its value belongs to the document's identity, while its layout remains the existing desktop-first ladder.
