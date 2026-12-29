# Spec: Page templates and dynamic values

Status: approved by the user (final review, 2026-12-29) — the map's destination
Amended: approved by the user (2026-12-29) — legacy parity, widget sidebar block and product action button (tickets 16–18)
Effort: `.scratch/dynamic-templates/` (wayfinder map `map.md`)
Decisions recorded in ADR-0057, ADR-0058, ADR-0059; vocabulary in `GLOSSARY.md` "Page templates".

## Problem Statement

Posts, products and their category pages are the only content an editor **cannot design**. Normal pages compose freely in the Puck editor, but the post detail, the product detail and the category archives are hard-coded views: changing their layout — where the title sits, whether the cover shows, what appears next to the body — requires a developer and a deploy. An editor who wants a product page with the price above the gallery, or a post page without a sidebar, cannot get there at all.

The second half of the problem is that even on pages editors *can* design, content that belongs elsewhere in the Installation is out of reach. The site name, the logo, the contact address all live in Installation settings, but a Puck page cannot display them: only the header and the footer consume settings today. And there is no way to design a page that shows "whatever this post's title is" — a page that works for every post, not for one.

## Solution

Introduce the **Page template**: a Puck document with no URL of its own, created in a new admin **Templates** section, assigned to a **page type** — post detail, product detail, post category archive, product category archive — and rendered for every matching request **instead of** the hard-coded view. When no template matches, today's views render unchanged: assignment is an override, never a migration.

Inside a template, editors compose the page from the existing blocks plus content of the entity being viewed, through **dynamic values**. Every compatible field gains a small dynamic button opening a picker of the **dynamic sources** compatible with that field — the post's title, cover and date; the product's price and gallery; the category's description — grouped by context (Post / Product / Category / Site), each previewing its value. A text field mixes free text and **tokens** (`Read more about {{ post.title }}`); an image or link field holds exactly one dynamic source, shown as a chip. **Installation settings** (site name, logo, contact email, social channels, organisation data) are available as sources on *every* page, templated or not.

The editor works against a **sample entity** — a real published post or product the user picks — so the canvas shows the template as it will actually render, resolving through the same resolver the published page uses. A dedicated **Post body** block renders the entity's rich-text body wherever the editor places it.

Page templates replace only the legacy **UI**; the non-UI behaviour of the hard-coded fallback stays: templated pages emit the same structured data (JSON-LD), normalize the post body through the active ad blocks, and keep the empty-archive redirects. The legacy hard-coded views are never modified and remain the fallback for installations that do not assign a template. The legacy post sidebar comes back as a **Widget sidebar** block (enabled widgets, no longer hard-coded), and product flows (Stripe checkout, ebook download, submission) are exposed through one generic **Action button** block backed by a code-registered action catalog, never through a family of special buttons.

## User Stories

1. As a **site editor**, I want to create a template for the post detail in the Puck editor, so that I can design how every post page looks without writing code.
2. As a **site editor**, I want to create a template for the product detail, so that the shop's product pages follow a design I control.
3. As a **site editor**, I want to create a template for a post category archive, so that category listing pages share my site's design language.
4. As a **site editor**, I want to create a template for a product category archive, so that shop category pages match the rest of the shop.
5. As a **site editor**, I want to assign a template as the default for a page type, so that every page of that type uses it without per-page work.
6. As a **site editor**, I want to override the default for one category, so that e.g. reviews get a different post layout from the rest of the blog.
7. As a **site editor**, I want an unassigned page type to keep rendering today's hard-coded view, so that adopting templates never breaks what already works.
8. As a **site editor**, I want a template with no published version to be skipped, so that a draft template never empties my site.
9. As a **site editor**, I want to save a template as a draft and publish it, so that I can iterate without exposing half-finished work.
10. As a **site editor**, I want to unpublish a template, so that the pages it served fall back to the previous rendering.
11. As a **site editor**, I want to see a template's version history, so that I can understand what changed and when.
12. As a **site editor**, I want to open a template's canvas against a real published post/product of my choice, so that I design against actual content rather than placeholders.
13. As a **site editor**, I want the canvas to resolve every dynamic value against that sample entity, so that what I see is what will be published.
14. As a **site editor**, I want the default sample to be the most recently published entity of the page type, so that I can start designing without any setup.
15. As a **site editor**, I want my chosen sample entity to persist while I edit but never be saved into the template, so that the document stays pure and my pick does not leak into what visitors see.
16. As a **site editor**, I want a small dynamic button inside every text field, so that I can insert a dynamic value exactly where I am writing.
17. As a **site editor**, I want to type `{{` and have the same picker open at the caret, so that keyboard-first insertion is as fast as the button.
18. As a **site editor**, I want the picker to offer only the sources compatible with the field I am in, so that I cannot build a broken page by accident.
19. As a **site editor**, I want the picker to group sources by context (Post / Site, Product / Site, Category / Site), so that I can find the right source at a glance.
20. As a **site editor**, I want each picker row to preview the source's value on the sample entity, so that I choose knowing what the token will render.
21. As a **site editor**, I want free text and tokens to coexist in one field (`Read {{ post.title }} now`), so that dynamic values compose with my own words.
22. As a **site editor**, I want existing marks (bold, highlight, link) to apply to a token like any text, so that styling stays in my hands.
23. As a **site editor**, I want to see tokens as chips while editing and resolved values on the canvas, so that the document is legible both raw and rendered.
24. As a **site editor**, I want an image field to accept exactly one image source shown as a chip (the post's cover, the product's cover, the settings logo), so that whole-value fields stay unambiguous.
25. As a **site editor**, I want a link's label to compose with tokens while its target stays a static link or a single URL source, so that links are both expressive and safe.
26. As a **site editor**, I want a save-time warning naming hand-typed tokens the registry does not know, so that my typos surface before publishing without blocking me.
27. As a **site editor**, I want an unrecognized token to render as the literal text it is, so that a mistake never blanks a page or errors out.
28. As a **site editor**, I want the entity's body (the post's article, the product's description) as a freely positionable block, so that I decide where the main content sits.
29. As a **site editor**, I want formatted values (a localized date, a formatted price), so that dynamic values appear production-ready without formatting work on my side.
30. As a **site editor**, I want a source that resolves to nothing (a post without cover) to render as empty text or the block's own empty state, so that missing data degrades gracefully and invisibly.
31. As a **site editor**, I want to use Installation settings — site name, logo, contact email, social links, organisation data — as dynamic values on **any** page, so that a single edit to settings propagates everywhere.
32. As a **site editor**, I want to copy a block containing tokens between pages and templates, so that my compositions are reusable.
33. As a **site visitor**, I want a templated post page to show the post's real title, cover, authors, date and body, so that the page is about the content I came for.
34. As a **site visitor**, I want a templated product page to show the real price, gallery and description, so that I can evaluate the product.
35. As a **site visitor**, I want my site's pages to stay fast and fresh after an edit, so that a published change appears without waiting a day.
36. As a **site visitor**, I want entity content (titles, descriptions) to be inert, so that no post or product can inject scripts into pages I view.
37. As a **site owner**, I want SEO (title, description, canonical) of a templated page to keep coming from the entity's SEO row, so that assigning a template never changes how search engines see my pages.
38. As a **site owner**, I want the template's assignment to survive every republish, so that publishing a new version never orphans my rules.
39. As a **developer**, I want page types registered in code (enum + typed registry entry declaring the model, context, sources, route patterns, scopes), so that adding a page type tomorrow is mechanical.
40. As a **developer**, I want the registry to fix each source's formatter and escaper, so that rendering and escaping are decided once, centrally, not per field.
41. As a **developer**, I want the same pure resolver used by the public render and the canvas, so that preview and production cannot drift apart.
42. As a **developer**, I want resolution as one hydrate pass over the document on the Smart-link walk precedent, so that the pipeline stays a single, testable seam.
43. As a **search engine**, I want a templated post, product or archive page to expose the same structured data as the hard-coded fallback, so that assigning a template never changes the rich results the page earns.
44. As a **site owner**, I want template content and dynamic values to never alter, suppress or duplicate the entity's JSON-LD, so that editors cannot break SEO by designing a page.
45. As a **site visitor**, I want a templated post body to keep the active ad blocks in the same positions and targeting as the legacy view, so that ad campaigns keep delivering on templated posts.
46. As a **site editor**, I want the template canvas to preview the post body with the same ad-block normalization as the published page, so that the design preview matches production.
47. As a **site visitor**, I want an empty post category archive to keep redirecting to `/blog` and an empty product category archive to `/shop/ebooks` even with a template assigned, so that empty taxonomy pages behave as before.
48. As a **site editor**, I want a **Widget sidebar** block that renders every enabled `POST_SIDEBAR` widget in the legacy order, so that I can recreate the legacy blog sidebar inside a template.
49. As a **site visitor**, I want the templated sidebar to stay sticky by default and to filter widget posts with the current post's categories, so that it behaves like the legacy sidebar.
50. As a **site editor**, I want the canvas to preview enabled widgets from a server snapshot with a selectable marker when there are none, so that I can place the sidebar without browser queries.
51. As a **site editor**, I want one generic **Action button** block in product templates with an action picked from a catalog, so that I can add checkout, download or submission without a family of special button blocks.
52. As a **site visitor**, I want the Action button to run the same Stripe checkout, gated ebook download or submission navigation as the legacy product page, and to degrade the same way when a flow is unavailable, so that templated products keep working.
53. As a **site editor**, I want the Action button to show only on product detail templates and to preview the sample product's availability in the canvas, so that I never place a button that cannot work on the entity.
54. As a **developer**, I want new product actions to be registered in a code catalog, so that extending the Action button is mechanical and the normal Button stays a simple link block.
55. As a **developer**, I want the legacy hard-coded views left untouched and parity proven by tests comparing both branches, so that installations that do not adopt templates keep working exactly as before.
56. As a **site owner**, I want product templates to offer checkout, download and submission through the Action button, so that assigning a product template does not stop sales or lead flows.

## Implementation Decisions

Everything below is decided; the ADR links record the hard-to-reverse core. Terminology follows `GLOSSARY.md` "Page templates" (Page template, Page type, Assignment rule, Dynamic value, Dynamic source, Token, Sample entity); "dynamic tag" — a competitor's term — is retired.

### Perimeter and fallback

- **v1 ships four page types**: post detail, product detail, post category archive, product category archive. All are overrides of existing hard-coded views; the shop's `download` and `submission` sub-routes are untouched.
- **An assigned template wins** over the hard-coded view; with no matching template the view renders exactly as today. Assignment is additive — no content migration, no big-bang switch.
- The tag archive, blog index and shop listing are **not** v1 page types: with the registry recipe below, registering them is mechanical and leaves no decision, so they are roadmap (see Further Notes), not spec scope.

### Storage — ADR-0057

- A dedicated **`TemplateRoot`/`TemplateVersion`** pair on the Site-region precedent (ADR-0037): the full Root + Version contract of ADR-0011, so draft/live/scheduled semantics, history and unpublish come for free. A template has **no slug and no URL** — it never renders as a standalone page.
- The root carries a `pageType` Prisma enum (`TemplatePageType`) plus a non-unique display name; identity is the id, because many templates can serve one page type. The version stays lean — `puckData`, status, version, author — with **no SEO row and no cover**: a template renders the entity's SEO and cover, never its own.
- Rules reference **roots, never versions**: an assignment survives every publish, and resolution always reads the live version.

### Assignment — ADR-0057

- A normalized **`TemplateAssignment`** table: one row per rule, holding the page type, the template, a scope of `TYPE_DEFAULT` | `CATEGORY` | `ENTITY`, and exactly one of four nullable target FKs (post category, product category, post root, product root — the page type and scope pick the meaningful column). `onDelete: Cascade` everywhere, so orphan rules are structurally impossible; circular rules are impossible because the specificity levels are flat.
- **Partial unique indexes** written by hand in the migration SQL (Prisma cannot express them), per `docs/agents/migration-check.md`: one default per page type, one rule per (type, category), one per (type, entity). No sort/priority column.
- **Resolution is most-specific-first**: entity → category → type default → hard-coded view; at most three indexed lookups per request. A template with no live version is skipped and the chain falls through — never an error page.
- A post in several categories whose rules all match breaks the tie by the post's own editorial category order (`PostCategory.sort`), then by category slug — deterministic with no UI.
- **v1 assignment UI is minimal**: the type default plus per-category override. The engine already understands `ENTITY` rules; the per-entity override UI is roadmap (see Further Notes).

### Page-type registry — ADR-0057

- Page types are a Prisma enum plus a **typed code registry** in the templates module. Each entry declares: the entity model, the context (detail/archive), the available dynamic sources (each with its **formatter and escaper**, per ADR-0059), the route patterns to revalidate, and the scopes the type admits. The Puck configuration reads the registry to build per-type fields.
- **Adding a page type is mechanical**: an enum value, a registry entry, at most one nullable FK column — carried by the migration the new model needs anyway. No user-defined page types at runtime, by design.

### Dispatcher

- A shared server helper, `resolveTemplate(pageType, ref)`, is called per route just before the hard-coded view: the page-then-post catch-all for the post detail, the shop category and product routes for product pages. Each route keeps its shape; templates render on the same route files as the views they override.

### Legacy parity

- **The hard-coded views are never modified.** An assigned template replaces their UI, but the non-UI behaviour they emit is carried by the templated branch itself; the legacy code stays byte-for-byte the fallback for installations that do not adopt templates.
- **Structured data (JSON-LD) is route-level and entity-derived.** The route that renders a template emits the entity's JSON-LD automatically, from the same entity row and Installation settings the hard-coded view uses, independently of the template's Puck document. The editor cannot suppress or alter it; a template's dynamic values and blocks never change structured data. The set matches the hard-coded fallback exactly: `BlogPosting` + `FAQPage` on post detail; `Product` (or `Course` + `Event` for a webinar with valid lessons) + `BreadcrumbList` + `FAQPage` on product detail; `BreadcrumbList` on product category archive; `ItemList` on post category archive, derived from the category's published posts with the same model read as the hard-coded view, independent of the collection blocks the template configures. `Organization` + `WebSite` stay in the layout on every page. The template branch composes the existing JSON-LD leaf components on its own; no helper is extracted from the legacy views. The pre-existing missing `BreadcrumbList` on `BlogPosting` stays out (separate SEO gap).
- **Post body ad blocks are preserved.** On a templated post detail the entity's TipTap body runs through the legacy ad-block selection (active campaign and block, exclusions by post/category/tag) and placement/word-count normalization before the Post body block renders it; the canvas sample preview applies the same normalization to the sample post's body. Product bodies never had ad-block normalization and stay raw.
- **Empty archive redirects are preserved.** A templated post category archive with zero published posts still redirects to `/blog`; a templated product category archive with zero published products still redirects to `/shop/ebooks`, matching the hard-coded target. A missing category keeps the hard-coded route's outcome.
- **Legacy UI not carried over:** `POST_BOTTOM` widgets, the `MODAL_POPUP` product pop, product FAQ/review sections, and the legacy `PostTemplate` quirk that renders nothing when a post has no categories remain out of this parity work (see Out of Scope and roadmap). The legacy Widget model itself is untouched.

### Composition — ADR-0058

- **One mechanism, hybrid by field kind.** Text fields hold free text with **tokens** inline — the Shopify model. Whole-value fields (image, link target) hold authored content or **exactly one** dynamic value of the compatible category, stored as a Smart-link-style discriminated union resolved at render. The field's type decides only what the picker offers and admits; the interpolation semantics never differ.
- **Storage is the raw string.** Tokens are `{{ sourceKey }}` inside the stored string — inside the HTML text nodes of a Content field. No block migration (every existing text prop is already in final form); copy/paste between pages and templates degrades to literal text; i18n sees strings; future document migrations diff text, not objects.
- **The grammar is closed.** A token is exactly `{{ <sourceKey> }}` from the registry: no free paths, no indexing, no filters in v1. Sources are pre-typed value providers with formatting fixed in the registry — the price token yields a formatted price, the date token a localized date. `\{{` is reserved as future escape syntax.
- **Fail-safe literal.** An unrecognized token — mistyped, pasted, retired — renders as the literal text it is, never an error, never a hole. Text legitimately displaying `{{ }}` interpolates when the key is registered: accepted, documented v1 limitation.
- **Rich text.** The Content field is inline Tiptap (ADR-0041), so a token is plain text in the document, rendered as a chip by a **view-only ProseMirror decoration** — zero schema change, so a downgrade can never lose content. Existing marks apply to a token as to any text; styling acts on the occurrence, never the source.
- **Smart links compose, not compete.** A link's label is a text field and takes tokens; its target stays whole-value — a static Smart link or a single URL source, never tokens inside a mixed URL.
- The resolver is a **new module** in the templates domain: the automations `{{ }}` engine is not imported (different vocabulary and trust model) but its two semantic rules are adopted — a value that is exactly one token resolves to the typed value, a mixed string resolves to text. The shared pieces move to `src/shared/` when the second importer (the pages module) lands, per the repo convention.

### Resolution pipeline — ADR-0059

- **One server-side pass** over the template's `puckData` — a value-based recursive walk on the `resolveSmartLinksInPuckData` precedent, the fourth hydration pass — consuming a **sources map**: the entity's sources plus the settings sources for a template, **settings-only for a normal page** (settings tokens work on every Puck page). The pass resolves both forms: whole-value unions and `{{ }}` tokens inside string props, including inside stored Content-field HTML (escaped at substitution by the registry's escaper).
- **"Post body" is the only block that knows about resolution**: no token can express a rich-text document, so the entity's TipTap body (the post's body, the product's description) renders through it as a server block in the `LatestPostsServer` pattern, freely positionable.
- **Canvas preview** extends the collection-preview metadata-snapshot pattern: the builder page reads the sample entity server-side once, at builder open, builds the same sources map the public pass would, and passes it through Puck metadata. The canvas resolves with the **same pure resolver**, so canvas and page cannot disagree. Default sample = the most recently published entity of the page type (the sample category for an archive); the user's pick is **builder UI state in the URL, never persisted**.

### Invalidation — ADR-0059

- **By type, through the registry's declared route patterns.** No template→entity map (not computable: tokens live in arbitrary props of arbitrary blocks).
- A new **`template` scope**: publishing, unpublishing or reassigning a template revalidates its page type's route patterns.
- **New category/tag/author scopes** — today no flow revalidates on those edits, a pre-existing gap a template rendering `{{ category.title }}` would expose to the 24h ISR backstop; they revalidate the same patterns plus the listing surfaces. This is a behavior change beyond templates and improves the hard-coded views too.
- Post/product edits and settings edits need **no change**: posts and products already revalidate the route files templates render on; settings already revalidate the root layout, which covers settings tokens on every page.

### Security — ADR-0058/0059

- The registry declares each source's **formatter and escaper**. A token in a plain string prop lands as text React escapes anyway; a token inside Content-field HTML is HTML-escaped at substitution; a whole-value image or link source resolves to a **validated URL** through the same semantics Smart-link resolution already uses. Entity content is **never interpolated into raw HTML**.
- A recognized source resolving to nothing (a post without authors) renders as **empty text**; a missing whole-value falls to the consuming **block's own empty state**. No system-injected placeholder, ever: the design stays the author's.

### Widget sidebar block

- A new **Widget sidebar** block is available in the **template palette only** (initially). It has no content fields — only the shared style and animation fields every block has — and renders the enabled `POST_SIDEBAR` widgets in their editorial `sort` order through the same widget components the legacy post sidebar uses (search box, posts, category, products, socials).
- It wraps the widgets in the legacy sticky container by default (`offsetTop = 100`, `offsetBottom = 20`), like the hard-coded post sidebar.
- On a post detail template the widget-post filter receives the viewed post's categories (the sample post's categories in the canvas); on other templates the block renders the widgets without a post-category context.
- The public render queries the enabled widgets on the server and renders nothing when there are none; the canvas keeps a selectable marker in that case and previews the enabled widgets from a server snapshot passed through Puck metadata (the collection-preview pattern), never fetching from the browser. The legacy sidebar and post template code stay untouched.

### Product action button

- A new **Action button** block is available in the **template palette only** and is offered only in `PRODUCT_DETAIL` templates. It is one generic block, not a family: the author picks one action from a code-registered catalog; the block reuses the Button's visual fields (label, variant, icon, styles, animation) but has no link target. The normal **Button** block stays a plain link block, untouched.
- v1 action catalog: `product.checkout` (paid products: creates the Stripe hosted checkout session with the product id and redirects; when the Stripe Integration is unavailable, renders the same checkout-unavailable notice as legacy), `product.download` (ebook in form mode with a form: opens the gated download modal with the product form, reCAPTCHA, email delivery, submission recording, automations and analytics event of legacy), `product.submission` (form-mode webinar/service: navigates to the product's submission sub-route). Applicability follows the hard-coded views: an action not applicable to the current entity renders no button publicly (the canvas shows the selectable marker with the reason). Adding a future action is a catalog entry, not a new block.
- Product context travels through Puck metadata from the server render and the builder sample snapshot — product identity, slug/url, type, acquisition mode, form and hydrated form content when present, title, cover and the boolean checkout availability (no integration secrets). The public template render resolves the same server-side context the hard-coded view uses; the canvas previews actions against the sample product.
- The sticky mobile bottom CTA and the scroll-to-summary behavior stay layout concerns (recreatable with a Button and styles), not actions.

### SEO and structured data

- Metadata stays **out of the canvas**, exactly as today: each route's `generateMetadata` produces title/description/canonical from the entity's SEO row. Assigning a template never changes a page's SEO, and the fallback is identical in both branches.
- Structured data stays out of the canvas too, and is emitted at route level for the templated branch (see Legacy parity above): same `application/ld+json` payloads as the hard-coded fallback for the same entity and settings, never suppressed or changed by the template document. The legacy views are not modified; the template branch composes the existing JSON-LD components itself.

### Picker UX — validated by the prototype ("Assemble the final spec" inputs, ticket 07)

- **One popover, two triggers**: the small dynamic button inside every compatible field (and on the canvas inline toolbar), and the `{{` typeahead opening the same popover at the caret. No global palette.
- The popover lists **only the sources compatible with that field kind**, **grouped by context** (Post / Product / Category / Site), each row **previewing its value against the sample entity**, with search.
- **Whole-value fields** display the chosen source as a chip/badge in place of the authored value.
- **Save-time validation = warn**: a non-blocking warning names hand-typed tokens outside the registry; rendering keeps the fail-safe literal.
- Raw-while-editing, resolved-on-canvas (the resolved-preview line) stand as prototyped. The visual reference is the throwaway branch `prototype/dynamic-tags-picker` (commit `c224742e`) — never merged; the user will consult the Elementor screenshots directly during implementation.

### Admin surface

- A new **Page templates** section in the admin, under Content (sidebar label "Page templates", URL `/admin/page-templates`, gated by `page_templates.read`): list per page type, create/edit in the builder, publish/unpublish, and the v1 minimal assignment UI (type default + per-category override).

#### Permissions

- New backoffice area `page_templates` with actions `read`, `create`, `update`, `delete`, `publish` (`PAGE_TEMPLATES_READ/CREATE/UPDATE/DELETE/PUBLISH` in `PERMISSIONS`). Separate from `pages` and from the marketing email templates' `templates` area: publishing a template changes the public rendering of an entire page type, and reusing `templates` would govern it with the email permission. The migration inserts the catalog rows and grants all five actions to `ADMIN` and `EDITOR` idempotently (the `site_layout` precedent).
- The tRPC router is `pageTemplates`, mapped to the area through `AREA_ALIASES` (`pageTemplates` → `page_templates`). Read procedures (`get*`) require `read`, creation `create`, save `update`, publish/unpublish `publish`, delete `delete`; assignment mutations require `publish` explicitly via `permissionProcedure`, because they change what visitors see immediately and path-derived mapping would send them to `update` or `delete`.
- Gating: the list/layout requires `page_templates.read`; creating a template requires `create`; opening a template's builder requires `update`; publish/unpublish and assignment writes require `publish`; deletion requires `delete`. UI controls (Save, Publish, Delete, assign) are hidden with `usePermission` when the permission is missing. `read` covers list, detail, version history and drafts in the admin section, with no draft/live split (drafts never render publicly), like `pages.read`.

### Source inventory (v1)

Derived from the models; the registry fixes the exact keys. Compatibility categories: **text**, **image**, **url**. Entity sources appear only in the templates of their type; settings sources everywhere.

**Post detail** (entity = the post):

| Key | Category | Rendering |
| --- | --- | --- |
| `post.title` | text | the post's title |
| `post.description` | text | the post's description |
| `post.publishedAt` | text | localized date (registry formatter) |
| `post.authorNames` | text | author names in editorial order, formatted list |
| `post.categoryTitles` | text | the post's category titles, formatted list |
| `post.tagTitles` | text | the post's tag titles, formatted list |
| `post.cover` | image | the post's cover (empty → the Image block's empty state) |
| `post.url` | url | the post's public address |

The body renders via the **Post body** block, not a token.

**Product detail** (entity = the product):

| Key | Category | Rendering |
| --- | --- | --- |
| `product.title` | text | the product's title |
| `product.price` | text | formatted price (registry formatter) |
| `product.discountedPrice` | text | formatted discounted price |
| `product.isFree` | text | the free label when the acquisition mode is free, empty otherwise |
| `product.categoryTitle` | text | the product's single category title |
| `product.metadata.*` | text | the typed metadata of the product's own type (ebook, webinar), registered per type |
| `product.cover` | image | the product's cover |
| `product.firstGalleryImage` | image | the first gallery image in editorial order |
| `product.url` | url | the product's public address |
| `product.categoryUrl` | url | the product category's public address |

The description renders via the **Post body** block. The **full gallery** is a list no token can express: it renders through a dedicated block in the same server-block pattern (its exact shape is an implementation-ticket decision within that pattern, listed in the split below).

**Archives** (post category archive and product category archive; entity = the category):

| Key | Category | Rendering |
| --- | --- | --- |
| `category.title` | text | the category's title |
| `category.description` | text | the category's description |
| `category.url` | url | the category's public address |

The listing itself renders through the **existing collection blocks** (the `LatestPosts`/`Reviews` family and their `index/render/server` + metadata-preview pattern); passing the page's category context to them is wired in the implementation, within that established pattern.

**Settings** (every Puck page, templated or not):

| Key | Category | Rendering |
| --- | --- | --- |
| `settings.siteName` | text | the Installation's site name |
| `settings.contactEmail` | text | the contact address |
| `settings.organizationName` | text | the organisation name (falls back to site name) |
| `settings.organizationFounder` | text | the founder |
| `settings.organizationFoundingDate` | text | the founding date/year |
| `settings.organizationAddress` | text | the postal address |
| `settings.logoUrl` | image | the Installation's logo |
| `settings.siteUrl` | url | the site's origin |
| `settings.social.<channel>` | url | one URL source per configured social channel |

## Testing Decisions

A good test here asserts **external behavior only** — what the resolver produces from a document plus a sources map, what a route renders, which paths a mutation revalidates — never the internals of the walk, the registry shape or the block wiring. The system was deliberately designed so the interesting surface is small:

- **The resolver is the highest seam and the only new one.** It is a pure function over (document, sources map) → resolved document, shared by the public pass and the canvas snapshot; tests at this seam cover both consumers at once. Grammar cases: token in a plain prop, token inside Content-field HTML (escaped), the exact-single-token semantic (typed value, not text), mixed string (text), whole-value union, unrecognized token (literal), source resolving to nothing (empty text). Prior art: the **Smart-link resolution suite** in the site-regions module — the exact walk precedent, including its hostile-input cases.
- **Assignment is tested through `resolveTemplate`** against the test database: the specificity chain, the fall-through on no-live-version, the multi-category tie-break by editorial order, the partial uniques, cascade deletion of rules. Prior art: the pages module's Root+Version and publish suites, and the site-regions persistence tests.
- **Route-level end-to-end** (integration): no template → the hard-coded view, byte-identical to today; assigned template → resolved rendering on the same route; a template page resolving every source kind. The **hostile-input pass is a spec requirement, not a nice-to-have** (ticket 06): entity fields containing markup, hand-typed tokens, and pasted content attempting injection through **every field kind** (text prop, Content field HTML, image URL, link target), asserting nothing reaches the page un-escaped and no URL passes unvalidated.
- **Invalidation** is tested at the revalidation scopes (`template`, and the new category/tag/author scopes) — asserting the route patterns called, per scope. Prior art: the revalidation-scope suite in the shared library.
- **The picker** is a UI seam tested as the Puck suites test fields: rendering the compatible sources only, the context grouping, the two triggers, the chip for whole-value, and the save-time warning listing unrecognized tokens. Prior art: the rich-text field suites (decoration, caret insertion) and the block field suites in the Puck tests. The builder probe (browser probe against the agent environment) verifies the popover end-to-end in the real editor, as the prototype's headless check did.
- **The registry** gets a contract test: every declared source has formatter and escaper, every page type declares route patterns and admitted scopes — the invariants the pipeline depends on.
- **SEO regression**: assigning a template leaves `generateMetadata` output unchanged (same title/description/canonical as the hard-coded branch).
- **Legacy parity tests**: route-level integration comparing the `application/ld+json` payloads extracted from the rendered HTML of the hard-coded and templated branches for all four page types (same types and fields, no duplicates, template content/tokens cannot alter them), plus metadata identity; seeded active/excluded ad blocks produce the same normalized post body on the public template and the canvas sample, while product bodies stay raw; empty category archives with and without a template redirect to the same target. Prior art: the existing SEO regression tests and the route-level template suites.
- **Widget sidebar block**: rendering tests for enabled `POST_SIDEBAR` widgets in `sort` order through the legacy widget components, sticky default, public omission and canvas marker when none are enabled, post-category context on public and sample, server-snapshot preview, template-palette-only registration. Prior art: the collection-block and template sample/builder suites.
- **Action button**: block render tests for each catalog action per product type/acquisition mode, checkout request/redirect and unavailable notice, download modal flow (reCAPTCHA, email delivery, submission recording and GTM event mocked), submission navigation target, inapplicable action omission, sample-product canvas metadata, palette restriction to `PRODUCT_DETAIL`, action-catalog contract, unchanged Button behavior. Prior art: the product-detail degradation tests, the Puck block suites and the template sample/builder tests.

## Out of Scope

- **Conditional header/footer per template** — a redesign of the Site regions; separate effort.
- **Retiring the legacy Widget model** (`POST_SIDEBAR`/`POST_BOTTOM`/`MODAL_POPUP`) — overlaps the new system but is its own effort. The Widget sidebar block reads the existing `POST_SIDEBAR` widgets; the `POST_BOTTOM` widgets and the `MODAL_POPUP` product pop are not carried over in this round.
- **User-defined page types at runtime** — page types are code-registered by design.
- **The per-entity override UI** — the engine covers entity scope (ADR-0057); only the UI is post-v1.
- **The implementation itself** — this spec is the destination; build tickets are born from it.
- **Always-on source styling, per-token fallback, per-occurrence formatting, i18n of token strings** — deliberate grammar extensions, held out of v1 (`\{{` reserves the syntax space).
- **Author public pages** as link sources (no author routes exist today).
- **FAQ and product-scoped reviews blocks** — FAQ sections and product reviews stay future blocks; structured-data parity already preserves the FAQ and review schema. No new FAQ source or product review filter in this round.
- **Sticky mobile product CTA and scroll-to-summary** — layout concerns, recreatable with the Button block and styles, not Action button actions.
- **The missing `BreadcrumbList` on `BlogPosting`** — a pre-existing SEO gap, tracked separately, not part of legacy parity.

## Further Notes

### Decision register

| Decision | Where |
| --- | --- |
| Storage: dedicated Root+Version pair, no URL, lean version | [ADR-0057](../../docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md) · [Data model and assignment engine](issues/05-data-model-and-assignment-engine.md) |
| Assignment: scoped rule table, partial uniques, most-specific-first | ADR-0057 · same ticket |
| Registry: enum + typed code entries, mechanical page types | ADR-0057 · same ticket |
| Composition: tokens in raw strings, closed grammar, fail-safe | [ADR-0058](../../docs/adr/0058-dynamic-values-compose-as-raw-string-tokens-with-a-closed-grammar.md) · [Composing free text and dynamic values](issues/04-composing-free-text-and-dynamic-values.md) |
| Rich text: plain-text token + view-only decoration | ADR-0058 · same ticket |
| Pipeline: one hydrate pass, sources map, body block | [ADR-0059](../../docs/adr/0059-dynamic-values-resolve-in-a-hydrate-pass-with-registry-scoped-invalidation.md) · [Resolution pipeline, cache and security](issues/06-resolution-pipeline-cache-and-security.md) |
| Canvas: sample entity via metadata, URL state, same resolver | ADR-0059 · same ticket |
| Invalidation: `template` scope + new category/tag/author scopes | ADR-0059 · same ticket |
| Security: per-source escaper, validated URLs, empty fallbacks | ADR-0058/0059 · same ticket |
| Picker: popover with two triggers, chip, save-time warn | [Prototype: the dynamic tags picker](issues/07-prototype-the-dynamic-tags-picker.md) |
| Competitor model (Shopify interpolation, WordPress chain, Elementor cautionary tale) | [How competitors model dynamic templates](issues/01-how-competitors-model-dynamic-templates.md) (branch `research/competitors`) |
| Puck 0.24: zero core changes needed, no `templates` option | [What the Puck fork offers for dynamic tags](issues/02-what-the-puck-fork-offers-for-dynamic-tags.md) (branch `research/puck-fork`) |
| Legacy parity: route-level structured data, post ad blocks, empty archive redirects, legacy untouched | Ticket 16 · `docs/marketing/seo/schema.md` note |
| Widget sidebar block | Ticket 17 |
| Product action button and action catalog | Ticket 18 |

### Post-v1 roadmap (fog that graduated or was deferred by decision)

- New page types: tag archive, blog index, shop listing — mechanical registry entries once their hard-coded views are identified as override targets.
- Per-entity override UI on top of the existing `ENTITY` scope.
- Grammar extensions: `\{{` escape syntax, per-token fallback, per-occurrence formatting.
- A gallery block (whole-list rendering) if the implementation split does not already carry it.
- FAQ block and product-scoped reviews block (FAQ and review structured data already preserved by ticket 16).
- `POST_BOTTOM` widgets and the `MODAL_POPUP` product pop (legacy Widget model retirement remains its own effort).
- Further product action catalog entries; sticky mobile CTA as a layout pattern if needed.

### Proposed implementation split

Ordered; each ticket lands testable. Born as `ready-for-agent` issues (09–15) in `.scratch/dynamic-templates/issues/` at the user's instruction, via `to-tickets`, at spec approval.

1. **Schema + registry skeleton** — `TemplateRoot`/`TemplateVersion`/`TemplateAssignment`, the Prisma enum, the partial-unique migration (checked per the migration-check doc), the registry types with the four v1 page types and their route patterns. No UI.
2. **Assignment engine** — `resolveTemplate` with the specificity chain, tie-break and fall-through; the `template` revalidation scope; the admin Templates section shell with the minimal assignment UI (default + per-category).
3. **Token grammar + resolver** — the pure resolver (sources map + document → document), the grammar (parse, exact-single-token, fail-safe), per-source formatters/escapers, the hostile-input unit suite. Shared placement decided when the pages module imports it.
4. **Hydrate pass + dispatcher** — the fourth pass in page hydration (settings-only for normal pages, entity + settings for templates), `resolveTemplate` wired before the hard-coded views (catch-all + shop routes), the Post body block, route-level end-to-end and SEO-regression tests.
5. **Source inventory + canvas preview** — the registry's source entries per the tables above (formatters, escapers, validated URLs), the sample-entity metadata snapshot with URL-carried pick, the new category/tag/author revalidation scopes.
6. **Picker** — the popover (compatible sources, context groups, previews, search), the in-field/canvas button and `{{` typeahead triggers, the whole-value chip, the view-only token decoration in rich text, the save-time warn pass; Puck suites + builder probe.
7. **Gallery + archive listings** — the whole-gallery block (if not already carried by 5) and the category-context wiring of the collection blocks in archives.

### Follow-up tickets (legacy parity and blocks, 2026-12-29)

Born from the post-implementation review, at the user's instruction, as `ready-for-agent` issues 16–18:

- **Legacy parity on templated pages** — ticket 16: route-level JSON-LD parity, post ad-block normalization public and canvas, empty archive redirects, parity tests, SEO schema note.
- **Sidebar widget block** — ticket 17: enabled `POST_SIDEBAR` widgets as a template-only block with sticky default and server snapshot preview.
- **Product action button** — ticket 18: one generic Action button block with a code-registered catalog (checkout, download, submission), product context in metadata, legacy degradation.

### Caveats carried from the research

- Every statement about Elementor's conflict resolution carries a **community-source caveat** — it is officially undocumented; our scoped rule table exists precisely to make that failure mode structurally impossible.
- Shopify's rendered-HTML cache TTL is undocumented; our answer is route-pattern revalidation with the 24h ISR backstop, which is fully under our control.

### Known v1 limitations (documented, accepted)

- Text legitimately displaying `{{ }}` interpolates when the key is registered; `\{{` is held in reserve.
- Hand-typed tokens can be wrong; the picker is the intended path, and save-time validation only warns.
- A post source pasted into a product template renders literally (registry vocabulary mismatch) — covered by the fail-safe and surfaced by the warn pass.
- A product template without an Action button does not process checkout, ebook download or submission: those flows are exposed through the Action button block (ticket 18), not injected by the template itself.
