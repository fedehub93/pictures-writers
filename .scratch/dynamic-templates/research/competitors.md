# Research: come gestiscono i competitor i template dinamici

Wayfinder ticket: "Come gestiscono i competitor i template dinamici" (`.scratch/dynamic-templates/issues/01`).
Branch: `research/competitors` (throwaway, never merged). Date: 2026-12-28.

**Question.** How do WordPress, Elementor and Shopify (plus Webflow/Framer as a control) model dynamic page templates and dynamic values: templatable page types and assignment hierarchy with conflict resolution, dynamic value sources with per-field typing, mixing free text + dynamic values, caching/invalidation when the referenced entity changes — and what to adopt for a Next.js + Puck CMS with a Root+Version content pattern and hardcoded-view fallback.

**Method.** Primary sources only: developer.wordpress.org, Elementor developer/help docs, shopify.dev, developers.webflow.com/university.webflow.com, framer.com/developers. Community reports are labelled `[community]` and kept separate from `[official]` facts. Where a mechanism is poorly documented, the file says so explicitly.

**Verdict TL;DR** (details in the last section):

- Adopt WordPress's **most-specific-match chain with a mandatory final fallback** (single → type → singular → index) as the assignment-resolution model; it maps 1:1 onto "template assegnato vince, altrimenti vista hardcoded".
- Adopt Shopify's **explicit single-assignment per resource** (no ambiguity, no conflict list to maintain) for per-entity overrides, and its **metafield-style typed value sources**.
- Adopt Elementor's **tag taxonomy grouped by context (Post/Archive/Site) and per-field category filtering**, but **reject its value-replacement model** in favor of Shopify-style interpolation of typed tokens inside free text.
- Invalidation: this repo's existing `revalidateContent()` (route-level `revalidatePath`, single instance, 24h ISR backstop — ADR-0001) is the right model; a dynamic-template route is just one more surface in that switch.

---

## WordPress

### 1. Templatable page types and assignment hierarchy

**Resolution mechanism.** WordPress uses the query string (URL) to decide which template to use: it (1) matches the query string to a query type, (2) selects the template order determined by the hierarchy, and (3) looks for template files with those specific names in the current theme's directory, using the first match. ([Theme Handbook – Template Hierarchy](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#overview))

**Single post chain** (exact order documented): `single-{post-type}-{slug}.php` (since WP 4.4) → `single-{post-type}.php` → `single.php` → `singular.php` → `index.php`. ([Theme Handbook – "Single Post"](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#single-post))

**Single page chain**: custom template file assigned to the page (see [`get_page_templates()`](https://developer.wordpress.org/reference/functions/get_page_templates/)) → `page-{slug}.php` → `page-{id}.php` → `page.php` → `singular.php` → `index.php`. ([Theme Handbook – "Single Page"](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#single-page))

**Category chain**: `category-{slug}.php` → `category-{id}.php` → `category.php` → `archive.php` → `index.php`. ([Theme Handbook – "Category"](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#category))

Missing files skip to the next candidate; if nothing matches, `index.php` is used. ([Theme Handbook – Overview](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#overview))

**Non-ASCII slugs** (since 4.7): dynamic parts of template names support both the un-encoded and URL-encoded form, in that order. Same for post slugs, term names, author nicenames. ([Theme Handbook – Non-ASCII Character Handling](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#non-ascii-character-handling))

**Child themes**: a file in the child theme overrides the same file in the parent; a *more specific* template wins regardless of which theme it is in (child `category-unicorns.php` beats parent `category.php`; parent `category-unicorns.php` beats child `category.php`). ([Theme Handbook – Overview](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#overview))

**`template_include` filter**: executed immediately before WordPress includes the predetermined template file, letting plugins override the default template behavior; applied as `$template = apply_filters( 'template_include', $template )` in `wp-includes/template-loader.php`. ([`template_include` hook reference](https://developer.wordpress.org/reference/hooks/template_include/))

**`get_query_template()`** implements the hierarchy per template type: sanitize `$type`; build the candidate list; apply the `{$type}_template_hierarchy` filter (since 4.7) to the candidate array ("in descending order of priority", "the last element … should always be the fallback template"); call `locate_template( $templates )`; then `locate_block_template( $template, $type, $templates )`; finally apply the `{$type}_template` filter and return the path. ([`get_query_template()` reference](https://developer.wordpress.org/reference/functions/get_query_template/)) The handbook's "Filter Hierarchy" section lists all `{$type}_template` filters and shows a worked example of injecting `author-{role}.php` into the chain. ([Theme Handbook – Filter Hierarchy](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#filter-hierarchy))

### 2. Conflict resolution when multiple candidates match

- WordPress "uses the **first matching template file** as specified by the hierarchy" — most specific candidate wins, document order; it searches down the hierarchy until it finds a match and stops. ([Theme Handbook – Overview](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#overview))
- [`locate_template()`](https://developer.wordpress.org/reference/functions/locate_template/) "retrieves the name of the highest priority template file that exists" — the per-candidate search primitive. ([`get_query_template()` – Related](https://developer.wordpress.org/reference/functions/get_query_template/))
- For block templates, [`resolve_block_template()`](https://developer.wordpress.org/reference/functions/resolve_block_template/) queries `wp_template` posts matching the hierarchy slugs (`slug__in`) and explicitly **sorts the results by each slug's priority position in the hierarchy** before returning the first one. ([`resolve_block_template()` source](https://developer.wordpress.org/reference/functions/resolve_block_template/#source))

### 3. Block themes (full-site editing)

**`wp_template` / `wp_template_part` posts.** Block templates live initially as files in the theme folder; when a user edits a template or template part in the Site Editor, the theme file is kept as-is and "a forked version of the template is saved to the `wp_template` custom post type (or `wp_template_part` for template parts)", so at any time a mix of theme files and CPT templates renders the site. ([Block Editor Handbook – Full Site Editing Templates, "Storage"](https://developer.wordpress.org/block-editor/explanations/architecture/full-site-editing-templates/#storage))

**Synchronization.** Core duplicates theme templates into the `wp_template`/`wp_template_part` CPTs with `auto-draft` status; untouched theme templates stay `auto-draft`, edited ones become `publish`. Consequently template resolution "only need[s] to consider the custom post type templates". ([Block Editor Handbook – "Synchronization"](https://developer.wordpress.org/block-editor/explanations/architecture/full-site-editing-templates/#synchronization))

**Resolution priority (block themes)** — three locations, in order: (1) user-created/saved templates in the database under the `wp_template` post type, (2) child theme's `/templates` folder, (3) theme's `/templates` folder. Saved customizations in the database "overrule any templates in your theme". ([Theme Handbook (block) – Template Hierarchy](https://developer.wordpress.org/themes/templates/template-hierarchy/#overview), [Theme Handbook (block) – Templates](https://developer.wordpress.org/themes/templates/templates/)) `index.html` is the only required block-template file. ([same](https://developer.wordpress.org/themes/templates/template-hierarchy/#overview))

**Front page / 404 / archive in block themes** (same handbook page):

- Front page: `front-page.html` always takes precedence regardless of the Settings → Reading choice; otherwise it falls back to the Home hierarchy ("Your latest posts") or the Page hierarchy ("A static page"). Home hierarchy: `front-page.html` → `home.html` → `index.html`. ([Front page](https://developer.wordpress.org/themes/templates/template-hierarchy/#front-page-hierarchy), [Home](https://developer.wordpress.org/themes/templates/template-hierarchy/#home-hierarchy))
- 404: `404.html` → `index.html`. ([404](https://developer.wordpress.org/themes/templates/template-hierarchy/#404-not-found-hierarchy))
- Category archive: `category-{slug}.html` → `category-{id}.html` → `category.html` → `archive.html` → `index.html`; general taxonomy terms: `taxonomy-{taxonomy}-{term}.html` → `taxonomy-{taxonomy}.html` → `taxonomy.html` → `archive.html` → `index.html`. ([Category](https://developer.wordpress.org/themes/templates/template-hierarchy/#category-hierarchy), [Taxonomy term](https://developer.wordpress.org/themes/templates/template-hierarchy/#taxonomy-term-hierarchy))

**Hybrid themes (block templates + classic PHP fallback).** The mechanism is visible in the code reference, not handbook prose: `get_query_template()` first runs `locate_template()` (classic PHP), then passes the result to [`locate_block_template()`](https://developer.wordpress.org/reference/functions/locate_block_template/), which "finds a block template with equal or higher specificity than a given PHP template file". Its documented source shows: it is gated on `current_theme_supports( 'block-templates' )`; if a PHP template was found, the candidate list is truncated so **only block templates with equal or higher specificity are considered**; if a matching block template exists it returns `wp-includes/template-canvas.php`, otherwise it **falls back to the PHP template** found earlier. ([`locate_block_template()` reference](https://developer.wordpress.org/reference/functions/locate_block_template/))

- The Theme Handbook defines hybrid themes: "classic themes that have adopted some modern block-related features … a widely agreed-upon term by the community, but … not an 'official' theme type. At the end of the day, hybrids are still classic themes." ([What Is a Theme? – Hybrid themes](https://developer.wordpress.org/themes/getting-started/what-is-a-theme/#hybrid-themes)) Since WP 5.9, hybrid themes can mix PHP and HTML template files via theme support. ([Developer Blog – Hybrid themes](https://developer.wordpress.org/news/2024/12/bridging-the-gap-hybrid-themes/))
- What makes a theme a *block* theme: minimally an `index.html` template in the `/templates` (or `/block-templates`) folder. ([Block Editor Handbook – Themes](https://developer.wordpress.org/block-editor/how-to-guides/themes/#block-theme))
- The classic hierarchy page notes "the template hierarchy is the same" for block themes, only with `.html` files. ([Theme Handbook – classic Template Hierarchy](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#overview))
- **Edge case (documented):** embed templates are *not* supported by the block template system; they must be PHP files in the theme root, and embed does not fall back to `index`. ([Embed hierarchy](https://developer.wordpress.org/themes/templates/template-hierarchy/#embed-hierarchy))

### 4. Dynamic values in templates

- Template tags "are used within themes to retrieve content from your database" and "print dynamic content"; a tag is a PHP code tag + a WordPress function + optional parameters (e.g. [`the_title()`](https://developer.wordpress.org/reference/functions/the_title/), [`get_header()`](https://developer.wordpress.org/reference/functions/get_header/), `bloginfo( 'name' )`). ([Theme Handbook – Template Tags](https://developer.wordpress.org/themes/classic-themes/basics/template-tags/#what-is-a-template-tag))
- Classic template files are PHP files "that contain a mixture of HTML, Template Tags, and PHP code" — literal markup interleaved with dynamic function calls; in block themes, blocks replace template tags. ([Theme Handbook – Template Files](https://developer.wordpress.org/themes/classic-themes/basics/template-files/))
- Many tags (e.g. `the_content()`, `the_excerpt()`) must run inside [The Loop](https://developer.wordpress.org/themes/basics/the-loop/) because they require the global post object. ([Template Tags, "Within the Loop"](https://developer.wordpress.org/themes/classic-themes/basics/template-tags/#using-template-tags-within-the-loop))
- **i18n**: translatable strings are wrapped in i18n functions (`__()`, `_e()`, …) with a text domain. ([Common APIs – Internationalization](https://developer.wordpress.org/apis/handbook/internationalization/#the-basics))
- **Escaping wrappers**: output should be escaped late with `esc_html()`, `esc_attr()`, `esc_url()` etc.; the localization+escaping helpers combine both — `esc_html_e( 'Hello World', 'text_domain' )` is documented as identical to `echo esc_html( __( 'Hello World', 'text_domain' ) )`, with siblings `esc_html__()`, `esc_html_x()`, `esc_attr__()`, `esc_attr_e()`, `esc_attr_x()`. ([Common APIs – Escaping Data](https://developer.wordpress.org/apis/security/escaping-data/))

### 5. Caching and invalidation

**No page cache in core; per-request rendering.** Core ships no full-page cache. The official administration docs treat page caching as plugin/host territory: "Plugins like W3 Total Cache, WP Super Cache and Cache Enabler can be easily installed and will cache your WordPress posts and pages as static files." ([Advanced Administration Handbook – Cache](https://developer.wordpress.org/advanced-administration/performance/cache/#caching-plugins)) The `WP_CACHE` constant "does not enable caching by itself" — it only loads the `advanced-cache.php` drop-in early, which page-caching plugins provide. ([wp-config.php – Cache](https://developer.wordpress.org/advanced-administration/wordpress/wp-config/#cache))

**Cache layers are separate systems** (official table): page cache = `advanced-cache.php` drop-in; object cache = `object-cache.php` drop-in; opcode cache = PHP OPcache; browser cache = HTTP headers/CDN. "Persistent object cache and page cache are separate systems." ([Cache layers](https://developer.wordpress.org/advanced-administration/wordpress/wp-config/#cache-layers))

**Object cache is per-request by default.** "By default, the object cache is non-persistent. This means that data stored in the cache resides in memory only and only for the duration of the request." ([`WP_Object_Cash` class reference](https://developer.wordpress.org/reference/classes/wp_object_cache/)) With no page cache and a per-request object cache, every front-end request re-renders templates against the database; there is no rendered-page artifact to invalidate.

**Query caching.** `WP_Query` has caching parameters — `cache_results` (post information), `update_post_meta_cache`, `update_post_term_cache`. ([`WP_Query` – Caching Parameters](https://developer.wordpress.org/reference/classes/wp_query/#caching-parameters))

**Invalidation on entity change.** When a post changes, [`clean_post_cache()`](https://developer.wordpress.org/reference/functions/clean_post_cache/) deletes the post from the object cache (`wp_cache_delete()` for the `posts` and `post_meta` groups), cleans the associated term object cache, fires the `clean_post_cache`/`clean_page_cache` actions, and calls `wp_cache_set_posts_last_changed()`; it is invoked by `wp_insert_post()`, `wp_delete_post()`, `wp_publish_post()` and others. ([`clean_post_cache()` reference](https://developer.wordpress.org/reference/functions/clean_post_cache/)) Some cache groups are designated non-persistent by design. ([`WP_Object_Cache`](https://developer.wordpress.org/reference/classes/wp_object_cache/))

### Poorly documented on developer.wordpress.org

- **Hybrid PHP/block fallback rules**: the "equal or higher specificity" interplay between `.html` block templates and `.php` classic files exists only in the [`locate_block_template()` / `resolve_block_template()` code reference](https://developer.wordpress.org/reference/functions/locate_block_template/); no handbook page describes it in prose.
- **Handbook inconsistency**: the block-theme handbook's [Page hierarchy](https://developer.wordpress.org/themes/templates/template-hierarchy/#page-hierarchy) lists `{custom-template}.html → page-{post_name}.html → page-{post_id}.html → page.html → index.html` and **omits `singular.html`**, while the [classic-themes handbook](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#single-page) includes `singular.php` in the equivalent chain. The two pages disagree.
- **`{$type}_template_hierarchy` filter** (candidate-list manipulation, since 4.7) is documented only in the [`get_query_template()` source](https://developer.wordpress.org/reference/functions/get_query_template/); the handbook's [Filter Hierarchy section](https://developer.wordpress.org/themes/classic-themes/basics/template-hierarchy/#filter-hierarchy) only lists the older `{$type}_template` filters.
- **Page-cache invalidation**: what happens to already-cached pages when content changes is not documented anywhere on developer.wordpress.org — core has no page cache, so there is no core invalidation behavior to document.
- **Per-request rendering as a design statement**: no single official page states "WordPress renders every request from scratch with no page cache"; that must be assembled from the object-cache non-persistence note plus the plugin-based page-cache framing.

### Takeaway for this repo

WordPress's hierarchy is a **pure most-specific-first chain over an ordered candidate list**, whose last element is always the mandatory fallback (`index.php`). Every dynamic segment (post type, slug, term, author) is just a candidate generator; conflicts never exist because only one candidate can win *by position*. The block-era addition — DB-stored editable templates that override immutable theme files, with hybrid fallback to PHP files — is the closest analogue to this repo's "Puck template wins, else hardcoded view" requirement.

---

## Webflow & Framer (control group)

### 1. Webflow CMS Collection Pages

- **A Collection defines one dynamic page template.** When you create a Collection, Webflow automatically creates a blank Collection page — "a dynamic template that powers individual pages for each Collection item… All Collection pages share the same layout and design, so when you update the Collection page, you're updating the template for every item." ([Structure and style Collection pages](https://help.webflow.com/hc/en-us/articles/33961277976467-Structure-and-style-Collection-pages); [CMS Collection page glossary](https://university.webflow.com/glossary/cms-collection-pages)). The University states each Collection "uses a single page template and schema" for all entries ([Manage CMS Collections](https://university.webflow.com/lesson/modifying-a-collection-cms)).
- **Item fields as dynamic values.** "Any option highlighted in purple or containing a purple icon above it in the Settings panel can be connected to a Collection field" — Settings panel → click the purple icon on a setting (Text, Image, Alt Text) → choose the field ([Structure and style Collection pages](https://help.webflow.com/hc/en-us/articles/33961277976467-Structure-and-style-Collection-pages)). Current docs frame this as the general "Connect" mechanism: click the Connect icon (purple dot) next to an element setting or component prop (text value, image source, link URL) and choose a data source ([Static vs. dynamic content](https://help.webflow.com/hc/en-us/articles/33961340094611-Static-vs-dynamic-content)).
- **Dynamic values extend to page settings:** SEO meta title/description, Open Graph, RSS feed fields, and custom code can be templated with Collection fields, "resulting in unique information for each Collection item page" ([Structure and style Collection pages](https://help.webflow.com/hc/en-us/articles/33961277976467-Structure-and-style-Collection-pages)).
- **Filtering/sorting** applies to Collection *lists* (dynamic vs. curated lists, filters, sort, pagination, limits): see [Filter Collection lists](https://help.webflow.com/hc/en-us/articles/33961242538259-Filter-Collection-lists), [Sort Collection lists](https://help.webflow.com/hc/en-us/articles/33961326669587-Sort-Collection-lists), [Dynamic content limits](https://help.webflow.com/hc/en-us/articles/33961370432275-Dynamic-content-limits) (up to 40 lists per page incl. nested, max 10 nested lists, 3 nesting levels; a list displays max 100 items by default; no nesting inside components).
- **Multi-image and rich text fields.** Multi-image fields "add multiple images which can be used as regular images or background images," and can bind directly to a lightbox's media field ([Multi-image Collection field](https://help.webflow.com/hc/en-us/articles/33961308586899-Multi-image-Collection-field)). Rich text fields are for "long-form content in the CMS" vs. plain text for short unformatted text ([Rich text Collection field](https://help.webflow.com/hc/en-us/articles/33961332768275-Rich-text-Collection-field)); once a rich text element is bound, its inner elements are no longer individually editable except in the CMS ([Rich text element overview](https://university.webflow.com/lesson/rich-text-elements)).
- **Fallback between template and static pages: none documented.** Collection pages and static pages are distinct page types; every item of a Collection gets the same template, and no per-item template override or template→static fallback mechanism appears in the docs. (Absence of documentation; also "Collection pages aren't available as link targets for static elements" — [Structure and style Collection pages](https://help.webflow.com/hc/en-us/articles/33961277976467-Structure-and-style-Collection-pages).)

### 2. Webflow dynamic data binding limits

- **Binding replaces the whole setting.** The documented operation connects a single element setting or component prop (e.g. a "text value") to a single data source ([Static vs. dynamic content](https://help.webflow.com/hc/en-us/articles/33961340094611-Static-vs-dynamic-content)).
- **Mixing free text + dynamic value inside one text element: not documented as supported.** No official doc describes interleaving literal text with field tokens in a normal text element; the connection UI documents whole-setting binding only. Chaining multiple fields with plain text (e.g. `"Written by {{Author}} on {{Date}}"`) remains an open feature request on Webflow's official wishlist ([wishlist.webflow.com/ideas/WEBFLOW-I-33441](https://wishlist.webflow.com/ideas/WEBFLOW-I-33441) — community-facing, but hosted by Webflow). **Interpolation IS documented for Code Embeds:** "The binding appears inline in your code as a placeholder token. When the page renders, Webflow substitutes the token with the actual value" ([Use dynamic data in custom code embeds](https://help.webflow.com/hc/en-us/articles/33961390851731-Use-dynamic-data-in-custom-code-embeds)). This asymmetry is poorly documented — there is no article stating explicitly that plain text elements cannot mix sources.
- **Conditional visibility: yes, documented.** Conditionals can control visibility, switch values, component variants, text, attributes, images, and video, with rules per data type (Contains / Starts with for text, Is On/Off for switches, Contains any for multi-references), condition groups with any/all logic, and fallback values. Hidden elements "aren't included in your published site's code." Sources: component props, CMS fields (in Collection lists/pages), and current locale data ([Conditionals](https://help.webflow.com/hc/en-us/articles/33961320868115-Conditionals)).

### 3. Webflow publishing/caching

- **Publish model, not per-request rendering.** Design and content changes go live only through a publish action: choose domains in the publish modal and publish; you can also publish to the `*.webflow.io` staging subdomain only ([How do I publish or unpublish a Webflow site?](https://help.webflow.com/hc/en-us/articles/33961351954579-How-do-I-publish-or-unpublish-a-Webflow-site)).
- **CMS item publishing is separate and granular.** Items can be *Publish now* (live immediately), *Queue for next site publish*, *Unpublish* (removed immediately, reverts to Draft), *Schedule*, or *Archive* (live items are removed "with the next full-site publish"); draft changes are never auto-published ([Save and publish Collection items](https://help.webflow.com/hc/en-us/articles/33961230697107-Save-and-publish-Collection-items)). Webflow explicitly markets publishing "Collection items individually and separately from the rest of your site" and single-page publishing ([publish/unpublish article](https://help.webflow.com/hc/en-us/articles/33961351954579), [webflow.com/pricing](https://webflow.com/pricing)). So: **content changes can ship per item; design/template changes require a site (or single-page) publish.**
- **Delivery.** "Webflow uses a global content delivery network to deliver your site's files from servers close to your visitors" ([Understand site performance](https://help.webflow.com/hc/en-us/articles/57072891912979-Understand-site-performance)); bandwidth counts "every byte Webflow's CDN delivers" ([Bandwidth overview](https://help.webflow.com/hc/en-us/articles/33961410031507-Bandwidth-overview)). **The claim that published pages are pre-generated static HTML is not stated outright in the Help Center** — it is a push-to-publish + CDN model in all official descriptions.

### 4. Framer CMS

- **Collections, fields, binding.** A CMS detail page is created via Pages → New CMS Page → select collection → Detail Page; "Layers and Component properties connect to collection fields through CMS variables… The values change for each item while the shared page layout remains the same" — the item dropdown previews different records, and a layout edit applies across the collection. Visibility conditions can hide an element per item (e.g., hide a button when its URL field is empty) ([Academy: Create one reusable page for every CMS item](https://www.framer.com/academy/lessons/create-a-cms-detail-page-in-framer)). In collection lists, you select an element, click the CMS icon next to the property to bind (e.g., Content for text, Fill for images), and configure layout, item limits, sorting, filtering, pagination, and empty states ([Academy: Create CMS collection lists](https://www.framer.com/academy/lessons/creating-cms-collection-lists)).
- **Field types** (documented on the plugin API, developer docs): boolean, color, number, string, formattedText (rich text, HTML or Markdown), image, file, link, date, enum, collectionReference, multiCollectionReference, and array (gallery of images); up to 30 custom fields per collection; items carry `id`, `slug`, `draft` status and `fieldData` ([framer.com/developers/cms](https://framer.com/developers/cms)).
- **Fallback chain: not documented.** Framer's docs describe a CMS detail page as a distinct page type; there is no documented per-item override or fallback to a regular page. A one-detail-page-per-collection rule appears in community/third-party material but **is not stated in framer.com help/developers docs** — poorly documented.
- **Publish model.** Publish button → framer.app domain or custom domain; Pro plans get Staging/Production tabs with "Deploy Latest"; "View Changes" review before publishing ([Publishing your Framer website](https://framer.com/help/articles/publishing-your-framer-website)). Nothing goes live without a publish: on-page edits on the live site must be "reviewed and published by a collaborator with publishing permissions before they become visible" ([Using on-page editing](https://framer.com/help/articles/on-page-editing)). Marketing pages describe hosting on a "fast global CDN" with staging and rollback ([framer.com/publish](https://framer.com/publish)), but **the Help Center does not document the rendering architecture (static generation vs server rendering)** — poorly documented on primary sources.

### 5. Documented conflicts/limitations

- **Webflow — one template per Collection:** each Collection uses a single page template and schema; per-item design deviation is achieved via conditionals/variants, not separate templates ([Manage CMS Collections](https://university.webflow.com/lesson/modifying-a-collection-cms); [Conditionals](https://help.webflow.com/hc/en-us/articles/33961320868115-Conditionals)).
- **Webflow — display limits:** 40 Collection lists per page (incl. nested), 10 nested lists max, 3 nesting levels, 100 items per list shown, lists can't nest inside components; CMS storage caps depend on the Site plan ([Dynamic content limits](https://help.webflow.com/hc/en-us/articles/33961370432275-Dynamic-content-limits); [webflow.com/pricing](https://webflow.com/pricing)). Exact per-plan item counts are only on the pricing page, not in the Help Center.
- **Webflow — dynamic embeds don't track Ecommerce variant selection** (e.g., a bound price won't change when the visitor switches variants) ([Use dynamic data in custom code embeds](https://help.webflow.com/hc/en-us/articles/33961390851731-Use-dynamic-data-in-custom-code-embeds)).
- **Framer — localization × CMS:** Auto Translate "keeps your content automatically translated across all locales as you edit, both on the Canvas and in the CMS"; localization also supports hiding CMS items per locale and localized slugs/redirects ([Localization help hub](https://www.framer.com/help/localization/); [Academy: advanced localization](https://www.framer.com/academy/lessons/advanced-localization)).
- **Framer — plan limits touch the CMS:** e.g., the Free plan includes "10 CMS collections, 1,000 pages" ([What does the Free plan include](https://framer.com/help/articles/what-does-the-free-plan-include)); current collection/item caps live on [framer.com/pricing](https://framer.com/pricing) rather than in a help article.

### Poorly documented (explicit note)

1. Webflow: whether plain text and a field value can be mixed inside one ordinary text element — no doc says yes or no; only Code Embed interpolation is documented.
2. Webflow: the statement that published sites are pre-generated static HTML on a CDN — delivery via CDN is documented, HTML generation is not.
3. Framer: rendering architecture (static export/build) — not covered in help/developers docs.
4. Framer: the one-detail-page-per-collection rule and any template fallback behavior — not stated in official docs (only in third-party/community material).
5. Both: per-plan CMS item/page ceilings are delegated to marketing pricing pages rather than reference docs.

### Takeaway for this repo

Webflow and Framer anchor the control comparison: **one dynamic template per content type, whole-setting binding (no text interpolation outside code embeds), no documented fallback chain** — the exact opposite of this repo's requirements (rule-based assignment, mixed text + dynamic values, hardcoded fallback). Their one relevant idea is Webflow's **typed conditionals with fallback values** (hide/switch per data type when a field is empty), which maps onto "render nothing when the dynamic source is empty" cases.

---

## Shopify

Sources: shopify.dev (Shopify Dev) and help.shopify.com only.

### 1. JSON template assignment and resolution

**Theme structure and template files**

- Template files live in the `templates` directory of a theme. Each page type has a template type (`product`, `collection`, `page`, `blog`, `article`, `index`, `cart`, `search`, `404`, `password`, `list-collections`, `metaobject`, etc.). No template type is *required*, but "you must have a matching template for any page type that you want to render" — e.g., rendering a product page requires at least one template of type `product`. To render a metaobject page, the theme needs a template of type `metaobject/{metaobject-type}` (e.g. `metaobject/book`). ([Templates](https://shopify.dev/docs/storefronts/themes/architecture/templates))
- Two file types: **JSON templates** (data files that reference sections; any HTML/Liquid must live in a referenced section; merchants add/remove/reorder sections in the theme editor) and **Liquid templates** (`.liquid`, Liquid+HTML directly). A template can exist as only one or the other: if `product.liquid` exists, you can't create `product.json`. ([Templates](https://shopify.dev/docs/storefronts/themes/architecture/templates), [JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates))
- JSON template root attributes: `layout` (layout filename, or `false` for no layout — templates without a layout can't be customized in the theme editor), `wrapper`, `sections` (section IDs → section data), `order` (rendering order array). Limits: max 1,000 JSON templates per theme, 25 sections per JSON template, 50 blocks per section. ([JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates))
- Naming: filename must be a valid template type with an optional suffix for an alternate template, e.g. `product.json` or `product.alternate.json`. ([JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates))
- Sections referenced in a template must exist in the theme or rendering errors. Sections without `presets` in their schema must be added to the JSON file manually and can't be removed via the theme editor. ([JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates))

**Alternate templates**

- Name structure: `template-name.template-suffix.template-file-type` (e.g. `product.alternate.json`). They can be created locally, in the code editor, or in the theme editor. "You can't replace the default template with an alternate template" — if the default doesn't fit, you edit its code. ([Alternate templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/alternate-templates))
- Applying an alternate template: (1) assign it to the associated resource in the Shopify admin; (2) preview it in the theme editor; (3) render it on the storefront with the `view` URL parameter, e.g. `/products/example-product?view=alternate`. The `template` Liquid object identifies the currently used template. ([Alternate templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/alternate-templates))
- **Contextual templates**: when a merchant adapts a template for a buyer context (market/B2B), Shopify creates `index.context.<context-string>.json` — a file with `context` (`"market": "market-handle"`), `parent` (e.g. `index.json`), and section/block setting overrides. ([Alternate templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/alternate-templates))

**Assignment in admin and fallback**

- "Templates are assigned on a product, collection, page, blog, or blog post level. You create and edit templates in the theme editor, but you change a resource's assigned template in your Shopify admin." Assignment is a per-resource dropdown. Products and collections can also be reassigned in bulk via the bulk editor. ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates))
- Fallback: "All themes have a default template for collections, products, blogs, blog posts, and pages. These default templates are what your store's resources and content are displayed with, unless you create alternative templates." And: "When you delete a template, any online store resources that had the template assigned to them are displayed with the default template until you assign a different one." ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates))
- The assignment dropdown only shows templates available in the current live theme. Editing a template "apply to every page that uses the template." ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates))

**Theme editor behavior**

- Templates are accessed through the page selector in the theme editor; new templates are created from a template type + "Create template" (name + "Based on" an existing template, which pre-populates the same sections); renames/deletes must be done in the code editor. The editor can *preview* any compatible resource with a template, but "You still need to assign the template to the resource in the Shopify Admin." ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates))
- Metaobject templates: created in the theme editor after a metaobject definition with Storefront access; the first template for a definition must be the default and is automatically used by all active entries of that definition. ([Metaobject templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/metaobject))

**Online Store 2.0 / "sections everywhere"**

- Online Store 2.0 is the feature set built on JSON templates: "Sections on every page" (sections can be added/removed on most pages directly in the theme editor), **dynamic sources** (connecting metafields and resource attributes to theme settings), and app blocks. Upgrading is not mandatory; "vintage" themes are still supported. ([OS 2.0](https://shopify.dev/docs/storefronts/themes/os20))
- Help center definition: "Online Store 2.0 themes are themes that support sections on all pages, as well as dynamic sources." ([Theme versions](https://help.shopify.com/en/manual/online-store/themes/managing-themes/versions))
- Current Theme Store requirements state all themes must support "Sections Everywhere." ([Store requirements](https://shopify.dev/docs/storefronts/themes/store/requirements))

**Poorly documented**: what exactly happens when a resource is assigned an alternate template that no longer exists in the *live* theme after a theme switch (the dropdown is live-theme-only, but the fallback behavior in that specific case is not spelled out on either site).

### 2. Conflict resolution when multiple templates match

- There is **no priority/matching system** for templates. Resolution is purely: the explicitly assigned template for that individual resource (a single dropdown selection per resource), else the type-level default template. Corroborated by: one-template-per-resource assignment UI ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates)), the default-template fallback statements quoted above, and the dev docs' description that needing "different markup for the same template" is handled by creating alternate templates and assigning them to resources ([Alternate templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/alternate-templates)).
- One extra resolution layer exists — **contextual (market/B2B) templates and section groups**: a contextual file (e.g. `index.context.ca.json`) carries overrides relative to a named `parent` template/group for a specific market context, layered on top of normal template resolution. ([Alternate templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/alternate-templates), [Section groups](https://shopify.dev/docs/storefronts/themes/architecture/section-groups))
- The troubleshooting docs confirm resolution is per-resource: "If some products or collections are displaying differently than the others, then review the **Theme template** assigned to the products or collections in your Shopify admin." ([Troubleshooting](https://help.shopify.com/en/manual/online-store/themes/theme-support/troubleshooting))

**The outer page frame: layouts and section groups**

- Every theme must include `layout/theme.liquid`; layouts wrap all templates via `{{ content_for_layout }}` (and must include `{{ content_for_header }}` in `<head>`). Checkout pages don't use theme layouts. ([Layouts](https://shopify.dev/docs/storefronts/themes/architecture/layouts))
- Which layout renders a template: JSON templates use the `layout` attribute (`"full-width"` → `layout/full-width.liquid`; default `theme.liquid`; `false` = no layout); Liquid templates use the `{% layout %}` tag. ([Layouts](https://shopify.dev/docs/storefronts/themes/architecture/layouts), [JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates))
- **Section groups** are JSON files in the `sections` directory (e.g. `sections/header-group.json`) that let merchants add/remove/reorder sections in layout-controlled areas (header, footer). Schema: `type` (`header`, `footer`, `aside`, or `custom.<name>`), `name`, `sections`, `order`. They're rendered in a layout via `{% sections 'header-group' %}`. Same limits: 25 sections, 50 blocks. Shopify advises using section groups only for header/footer in most themes, and avoiding mixing static sections and section groups in one layout. ([Section groups](https://shopify.dev/docs/storefronts/themes/architecture/section-groups))
- `content_for_header` matters for the rendering pipeline: "Shopify can start sending the page to the browser when the layout reaches `{{ content_for_header }}`, before your template's sections render." ([Layouts](https://shopify.dev/docs/storefronts/themes/architecture/layouts))

### 3. Metafields and metaobjects as dynamic value sources

**Definitions, namespaces, keys**

- A metafield definition has: Name; **Namespace and key** (unique identifier, separated by `.`, only letters/numbers/`_`/`-`; e.g. `custom.color`); optional description; **Type** (chosen from a searchable list); optional validations (min/max, regex, choices); options for where it's available. ([Metafield definition parts](https://help.shopify.com/en/manual/custom-data/metafields/metafield-definitions/metafield-definition-parts))
- When a definition exists, the type applies to every instance of that resource type (e.g. all products enforce the "Ingredients" type). Values are always stored as strings via the Admin API regardless of type. ([List of data types](https://shopify.dev/docs/apps/build/metafields/list-of-data-types))
- **Where metafields are created**: "Metafields can be created in only the following ways: In the Shopify admin … Through an app" — not in Liquid. ([Metafield object](https://shopify.dev/docs/api/liquid/objects/metafield))
- On the storefront, merchants connect metafields to themes via **dynamic sources** in section/block settings (theme editor), or developers reference them directly in Liquid. ([Displaying metafields](https://help.shopify.com/en/manual/custom-data/metafields/displaying-metafields-on-your-online-store), [Dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources))

**The type system** ([List of data types](https://shopify.dev/docs/apps/build/metafields/list-of-data-types)):

- **Basic types**: `single_line_text_field`, `multi_line_text_field`, `rich_text_field`, `json`, `number_integer`, `number_decimal`, `boolean`, `date`, `date_time`, `url`, `link`, `color`, `money`, `rating`, `id`, `language`, plus ~40 "value + unit" measurement types (`dimension`, `weight`, `volume`, `area`, `energy`, `frequency`, etc.).
- **Reference types**: `product_reference`, `collection_reference`, `variant_reference`, `page_reference`, `article_reference`, `file_reference`, `metaobject_reference`, `mixed_reference`, `customer_reference`, `company_reference`, `order_reference`, `product_taxonomy_value_reference`.
- **List types** (`list.*`): JSON arrays of the above; `boolean`, `id`, `json`, `language`, `money`, `multi_line_text_field`, `rich_text_field` have no list counterpart; every reference type does.
- Deprecated legacy types (`integer`, `json_string`, `string`) return the value directly and are incompatible with metafield filters. ([Metafield object](https://shopify.dev/docs/api/liquid/objects/metafield))
- Types can be migrated with restrictions; metaobjects use the same data type system. ([List of data types](https://shopify.dev/docs/apps/build/metafields/list-of-data-types))

**Liquid access and rendering**

- Access path: `{{ resource.metafields.namespace.key }}`, with `.type`, `.value`, `.list?` properties. `.value` returns type-specific drops: `product_reference` → a product object, `file_reference` → a `generic_file`/media object, `json` → a JSON object navigable in Liquid, lists → arrays, `money` → a money object in presentment currency. ([Metafield object](https://shopify.dev/docs/api/liquid/objects/metafield))
- Gotcha (documented): if a key is `size`, `first`, or `last`, use bracket notation — `product.metafields.namespace["size"]` — or dot notation may resolve to the built-in filter. ([Metafield object](https://shopify.dev/docs/api/liquid/objects/metafield))
- **Typed rendering filters**:
  - `| metafield_tag` — generates a type-appropriate HTML element per metafield type (e.g. `single_line_text_field` → `<span>`, `product_reference` → `<a>`, `date` → localized `<time>`, `json` → `<script type="application/json">`, `rich_text_field` → `<div>` with formatted HTML, `file_reference` → `<img>`/`<video>`/`<a>` depending on file type; `metaobject_reference` takes a required `field:` parameter). ([metafield_tag](https://shopify.dev/docs/api/liquid/filters/metafield_tag))
  - `| metafield_text` — plain-text output per type (`product_reference` → product title, `file_reference` → file URL, `list.single_line_text_field` → sentence format "Toronto, Ottawa, and Vancouver"). ([metafield_text](https://shopify.dev/docs/api/liquid/filters/metafield_text))
  - Images: the `image_url` and `image_tag` filters "handle the most complex parts automatically: generating `srcset` attributes, adding `width` and `height` … and serving images from the CDN". ([Performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance), [image_url](https://shopify.dev/docs/api/liquid/filters/image_url), [image_tag](https://shopify.dev/docs/api/liquid/filters/image_tag))
- **Empty metafield behavior**: the help center documents the connected-dynamic-source case: "each product will display its own content when the metafield is filled in, and no content will display if the metafield is empty for that product". ([Troubleshooting](https://help.shopify.com/en/manual/online-store/themes/theme-support/troubleshooting)) **Poorly documented**: neither site states formal nil/`blank` semantics for `resource.metafields.namespace.key` in raw Liquid on the metafield object page; behavior for a missing metafield is only implied, not specified.

**Metaobjects**

- A metaobject definition specifies type identifier, fields (key/type/validations), access permissions (admin; storefront `public_read`), capabilities (e.g. `publishable`, renderable/web pages), and display config; one definition → many entries. Ownership: app-owned (`$app:` prefix, TOML) vs merchant-owned (GraphQL/admin-managed). ([Metaobjects](https://shopify.dev/docs/apps/build/metaobjects))
- Liquid access: the global `metaobjects` object — individual entries by type and handle: `{{ metaobjects.testimonials.homepage }}`; field values via `.title` / `.image.value`. `shop.metaobjects` is deprecated, replaced by the global `metaobjects`. ([metaobjects](https://shopify.dev/docs/api/liquid/objects/metaobjects), [metaobject](https://shopify.dev/docs/api/liquid/objects/metaobject), [shop](https://shopify.dev/docs/api/liquid/objects/shop))
- "Metaobjects are created in the Content page of the Shopify admin." ([metaobjects](https://shopify.dev/docs/api/liquid/objects/metaobjects))
- **"Dynamic content" pattern**: (a) metaobject entries rendered as standalone pages via `metaobject/{type}` templates — the first/default template is automatically used by all active entries of the definition ([metaobject templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/metaobject)); (b) metaobjects surfaced **inside** other pages as dynamic sources: store-visible metaobjects are available to any theme setting, or through `metaobject_reference`/`mixed_reference` metafields; a `list.metaobject_reference` iterates entries and displays the selected field per entry ([dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources)); (c) with the `publishable` capability enabled, a draft metaobject returns `nil` on the storefront. ([metaobject](https://shopify.dev/docs/api/liquid/objects/metaobject))
- Dynamic source compatibility and limits: `image_picker` settings accept `file_reference`; `text` settings accept `single_line_text_field`, `list.single_line_text_field`, `number_*`, `date`, `date_time`, `weight`, `volume`, `dimension`, `rating`, `money`; limits are 100 dynamic sources per JSON template / per general theme settings / per section group, 50 per single setting, 50 per static section. ([dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources), [displaying metafields](https://help.shopify.com/en/manual/custom-data/metafields/displaying-metafields-on-your-online-store))

### 4. Mixing free text + dynamic values in Liquid

- Literal text and Liquid outputs interleave freely: `{{ }}` denotes output, `{% %}` denotes logic; filters chain left-to-right. ([Liquid](https://shopify.dev/docs/api/liquid))
- Dynamic values can also be mixed into text **without code** through dynamic sources: "In a text or rich text setting, you can insert more than one dynamic source … Each text or rich text setting can have up to 50 dynamic sources, and each template can have up to 100 dynamic sources in total." ([Displaying metafields](https://help.shopify.com/en/manual/custom-data/metafields/displaying-metafields-on-your-online-store)) A section schema setting `default` can itself reference a dynamic source (e.g. `"default": "Featuring: {{ product.title }}"`), with the caveat that additional Liquid in the default is invalid and errors. ([Dynamic sources](https://shopify.dev/docs/storefronts/themes/architecture/settings/dynamic-sources))
- Typed rendering by metafield type: see the `metafield_tag` / `metafield_text` per-type tables. `rich_text_field` values are a structured JSON tree (root/paragraph/text/heading/list nodes with `bold`/`italic` flags and link objects), so themes render them as HTML rather than raw strings. ([List of data types, "Rich text formatting details"](https://shopify.dev/docs/apps/build/metafields/list-of-data-types))
- Escaping: `| escape` converts `< > ' &` to HTML entities ([escape](https://shopify.dev/docs/api/liquid/filters/escape)); `| newline_to_br` converts `\n` to `<br />` ([newline_to_br](https://shopify.dev/docs/api/liquid/filters/newline_to_br)).
- **i18n**: the `t` filter "Returns a string of translated text for a given translation key from a locale file" ([translate](https://shopify.dev/docs/api/liquid/filters/translate)). Storefront locale files (`locales/*.json`, one `*.default.json` required, IETF naming, max 3,400 translations/file, values ≤1,000 chars) hold theme strings and are editable by merchants through the Shopify Language Editor. Key merchant-vs-developer distinction: **theme chrome strings** live in locale files (merchant-editable, translated per language), while **page content and custom values** are merchant-entered metafields/resource fields referenced as dynamic values. ([Locales](https://shopify.dev/docs/storefronts/themes/architecture/locales), [Storefront locale files](https://shopify.dev/docs/storefronts/themes/architecture/locales/storefront-locale-files))
- Locale features relevant to mixed text: interpolation with arguments (`{{ 'layout.header.hello_user' | t: name: customer.first_name }}`), CLDR pluralization via `count`, `_html`-suffixed keys to opt a translation out of default escaping ("Translated content is escaped by default"), custom `date_formats` per locale file (must exist in every locale or a Liquid error renders). ([Storefront locale files](https://shopify.dev/docs/storefronts/themes/architecture/locales/storefront-locale-files))

### 5. Theme regeneration / caching / invalidation

**Rendering model**

- "Shopify renders Liquid templates server-side on every page request", and Liquid render time dominates TTFB. ([Performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance))
- **Page-level caching of rendered HTML**: the official Liquid-vs-Hydrogen comparison states for "Response caching": "**Shopify caches rendered pages. There's nothing to configure.**" ([Hydrogen performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance/hydrogen-performance)) The same page's intro: "On a Liquid theme, Shopify fetches the data, renders each page, and caches it."
- The rendering tier is the "Storefront Renderer (SFR)", which "handles storefront requests" and "significantly improves performance for cache misses, which are cases where a page or other requested data isn't found in cache memory." ([Platform performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance/platform))
- **Streamed HTML responses**: Shopify can send storefront HTML in two parts — the layout head down to `{{ content_for_header }}` first, then the remainder — "on most pages it does." Eligibility: the page renders from a JSON template (`.liquid`-template pages aren't streamed yet), `{{ content_for_header }}` is a plain output tag inside `<head>`, etc. Preview themes and the theme editor aren't streamed. ([Platform performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance/platform))

**Asset/CDN caching and invalidation**

- Shopify's CDN (Cloudflare-backed) caches files globally with Brotli/gzip, HTTP/3. For images: "all of your online store images are cached on thousands of servers around the world. When you make changes to your images, Shopify informs the CDN that the images have changed" via `asset_url`, which appends version numbers (`?v=1384022871`). Caveat: "If you link to an image without using the `asset_url` filter and upload a new version of the same media, then the image on your online store might not change to the new version for a day or more." Only allowlisted `v=`-style version params bust the cache. ([Platform performance](https://shopify.dev/docs/storefronts/themes/best-practices/performance/platform))
- Minified CSS/ES5 JS is "cached until the next time the file is updated." ([same](https://shopify.dev/docs/storefronts/themes/best-practices/performance/platform))
- Early Hints: "The first visit to a page right after you publish a change can arrive without them" — an explicit, documented example of change-vs-cache propagation. ([same](https://shopify.dev/docs/storefronts/themes/best-practices/performance/platform))
- **Poorly documented**: neither shopify.dev nor help.shopify.com publishes the storefront HTML cache TTL or its invalidation mechanism (when a saved theme/section/settings change or a product update appears vs. is purged). The dev docs confirm caching exists ("Shopify caches rendered pages") but not its expiry. The closest official guidance is the troubleshooting page's general steps (clear browser cache, test in incognito, verify you're on the live theme). ([Troubleshooting](https://help.shopify.com/en/manual/online-store/themes/theme-support/troubleshooting))

**Editor changes and section re-rendering**

- Theme editor: "When you edit your templates, your changes display in real time in the theme editor preview." ([Templates help](https://help.shopify.com/manual/online-store/themes/theme-structure/templates))
- **Section Rendering API**: request rendered HTML for sections via AJAX — `?sections=` (comma-separated list or array, up to five sections, JSON response of section-ID → HTML) or `?section_id=` (single section, HTML response), appended to any page URL; "The section inherits the Liquid context of the requested page," so `/products/{handle}?sections=…` renders with that product's data. You **cannot** specify section setting values through the API — existing template settings apply, otherwise defaults. Failed/nonexistent sections return `null` in the multi-section JSON; `section_id` misses return 404. ([Section Rendering API](https://shopify.dev/docs/api/ajax/section-rendering))
- Sections in JSON templates/section groups get dynamic IDs (`template--5678__image_banner`) ensuring uniqueness; statically rendered sections use the filename as ID. ([Section Rendering API](https://shopify.dev/docs/api/ajax/section-rendering))

### Takeaway for this repo

Shopify contributes two directly adoptable patterns. First, **assignment without ambiguity**: one explicit template per resource, with a single type-level default as fallback — no conflict engine at all; the "rules" are just (assigned template → default for type → nothing else). Second, **typed dynamic sources with per-setting compatibility** (an `image_picker` accepts `file_reference` but not text; a text setting accepts a closed list of text-compatible types) and the same token-interpolation model for free text ("Featuring: {{ product.title }}"). The `?view=alternate` URL parameter is also the exact mechanism for previewing a template against a real entity without reassigning it.

---

## Elementor

Primary sources: developers.elementor.com and elementor.com/help (the current official help center, which absorbed the former docs.elementor.com). Community sources are labeled `[community]`. Archived docs.elementor.com articles are cited via Wayback Machine snapshots and marked as archived official documentation.

### 1. Theme Builder display conditions

**Condition types and options** [official]. Conditions determine where site part templates (header, footer, single, archive, WooCommerce product) are displayed. The condition picker is organized into: **Entire Site**, **Singular** (All Singular, Front Page, Posts — all posts or specific posts by selection, In Category, In Child Categories, In Tag, Posts by Author; Pages; Landing Pages; Media; Direct child of / Any Child of a specific page; 404 Page), **Archives** (Author Archive, Date Archive, Search Results, Posts Archive, Categories, Tags, direct/any child category), and **WooCommerce** (All Product Archives, Shop Page, Product Category, Product Tags, Products, etc.). ([Conditions](https://elementor.com/help/conditions/))

**Include/Exclude and multiple conditions** [official]. Each condition row is an explicit **Include** or **Exclude**; a template can carry multiple conditions (e.g. include all posts in category "Shirts" AND all in "Pants"). The same doc states: "If the condition conflicts with the conditions of another site part, a warning appears" when publishing. ([Conditions](https://elementor.com/help/conditions/))

**The "default" condition** [official]. When you first publish a site part, the conditions dialog opens with a default already selected — "If you want this site part to appear on all pages, leave the default setting as is and click Save & Close" (the default is Entire Site). ([Conditions](https://elementor.com/help/conditions/))

**Template publish status matters** [official]. A Green Dot in the Theme Builder dashboard = live site part (has display conditions); a Gray Dot = draft (no conditions assigned). Draft/Private templates do not render on the live site. ([Theme Builder](https://elementor.com/help/the-elementor-theme-builder/))

**Page-layout override** [official]. Only pages using "Default Template" in Page Settings receive a Single Page template, "even if they meet the Display Conditions criteria." Pages set to Canvas, Full Width, or any non-default template are excluded. ([Single Page site part](https://elementor.com/help/single-page-site-part/))

**Condition anatomy for developers** [official]. Conditions extend `\ElementorPro\Modules\ThemeBuilder\Conditions\Condition_Base`; each has a `get_type()` (group type), `get_name()`, `get_label()`, `register_sub_conditions()` and a `check( $args )` method. Conditions are also used by Popups and Custom Code. ([Theme conditions](https://developers.elementor.com/docs/theme-conditions/), [Condition check](https://developers.elementor.com/docs/theme-conditions/condition-check/))

**Condition groups and priority** [official, developer docs]. Conditions form a tree with three pre-defined group types — `general` (Entire Site), `archive`, `singular` — mirroring the WordPress template hierarchy. "Conditions Priority – The `get_priority()` method prioritizes the condition in a group type... Built-in conditions use a priority ranging between 0 and 100. When the `get_priority()` method is not defined... the default... returns 100." ([Condition group type](https://developers.elementor.com/docs/theme-conditions/condition-group-type/), [Condition structure](https://developers.elementor.com/docs/theme-conditions/condition-structure/))

**⚠️ Poorly documented officially: conflict resolution when multiple templates match.** Neither the current help center nor the developer docs state the rule used to pick *one* template when several published templates' conditions match the same page and location (specificity ordering, publish date, or otherwise). The only officially documented behavior is the *warning* shown at publish time. Community sources fill the gap: Nelio Software's docs state "Elementor gives priority to the newest template when multiple templates share the same conditions." [community] (https://neliosoftware.com/testing/help/how-to-test-elementor-global-templates/) The developer-doc `get_priority()` controls the *display order of conditions within the conditions-list UI*, not template-selection precedence — no doc ties it to selection.

**⚠️ Poorly documented: "Saved Conditions" list / manual ordering.** No current or archived official page documents a user-facing way to manually reorder templates or manage which matching template wins. The Theme Builder dashboard exposes per-template "Edit Conditions" and an "Instances" label, but no priority ordering UI is documented. [official, absence of documentation]

**Diagnosing which template applied** [official]. The Elementor Debugger shows, next to the front-end "Edit with Elementor" button, which Header/Footer/Template was assigned to the current page, plus messages: "Skipped, is not Published" (a draft template exists but is not applied) and "no templates for conditions" (no template matched this content). ([Elementor Debugger](https://elementor.com/help/elementor-debugger/))

**Free vs Pro** [official]. The Theme Builder is an Elementor Pro feature (introduced in Pro 2.0); free users see the Theme Builder dashboard with site parts shown as "available with Elementor Pro" only. ([Theme Builder](https://elementor.com/help/the-elementor-theme-builder/))

### 2. Dynamic Tags

**What they are, free vs Pro** [official]. "Dynamic tags interact with controls by extending the control functionality. They turn static controls into smart components... The dynamic tags functionality is defined in Elementor's core, but the basic version of Elementor does not support active dynamic tags. They are a feature of Elementor Pro, which includes dozens of dynamic tags." ([Dynamic tags dev docs](https://developers.elementor.com/docs/dynamic-tags/))

**User-facing taxonomy** [official]. The official tag list is grouped into: **Post** (Post Custom Field, Post Excerpt, Post ID, Post Terms, Post Time, Post Title, Post URL), **Archive** (Description, Meta, Title, URL), **Site** (Page Title, Site Tagline, Site Title, Current Date Time, Request Parameter, Shortcode, User Info, Site URL, Internal URL), **Actions** (Lightbox, Contact URL, Popup), **Media** (Featured Image Data), **Author** (Info, Meta, Name, URL), **Comments** (Number, URL), and **WooCommerce** (Product Price, Rating, Sale, Short Description, SKU, Stock, Terms, Title). ([Dynamic Tags](https://elementor.com/help/dynamic-tags-pro-2/))

**How a tag is configured per field** [official]. Click the Dynamic icon on a supported field, pick a tag from the dropdown, then click the tag name (or wrench icon) again to open that tag's own settings panel (e.g. ACF Field > Settings > Key). ([Elementor ACF](https://elementor.com/help/elementor-acf/))

**Field-to-tag filtering: categories vs groups — the key mechanism** [official, developer docs]. Two orthogonal concepts:

- **Groups** control where a tag appears in the dynamic tags panel list. Elementor core registers one built-in group (`base`); Elementor Pro registers `post`, `archive`, `site`, `media`, `action`, `author`, `comments`. The docs explicitly distinguish: "Groups control where a tag appears in the dynamic tags panel list... Categories are a separate concept: they control which controls a tag can appear on (for example, `text`, `url`, `image`, `color`)." ([Dynamic tags groups](https://developers.elementor.com/docs/dynamic-tags/dynamic-tags-groups/))
- **Categories** control which controls the tag can be applied to. Tag category constants: `NUMBER_CATEGORY`, `TEXT_CATEGORY`, `URL_CATEGORY`, `COLOR_CATEGORY`, `IMAGE_CATEGORY`, `MEDIA_CATEGORY`, `GALLERY_CATEGORY`, `POST_META_CATEGORY`. A tag declares return types via `get_categories()`; a control opts into dynamic values via settings `'dynamic' => ['active' => true, 'categories' => [...]]`. An Image control declaring the `image` category will therefore only list tags returning image data. ([Dynamic tags categories](https://developers.elementor.com/docs/dynamic-tags/dynamic-tags-categories/))
- User-facing corroboration: "Not all dynamic tags are available for all dynamic content fields. Only the applicable tags will be listed as options in a field's dropdown selection list." ([Dynamic Tags](https://elementor.com/help/dynamic-tags-pro-2/))
- Beyond text: dynamic values also work on image, number, color, and URL controls ("Beginning with Elementor Pro 2.7, numeric controls... can now use dynamic numbers"). [official, archived]

**Integration tags (ACF etc.)** [official]. Elementor's ACF integration adds an "ACF Field" dynamic tag (Post context) with Before/Fallback/After options in its Advanced tab; supported ACF field types are enumerated (text types, URL types, image/gallery; Pro-field types for oEmbed, date/time/color pickers); "Any ACF fields not included in this list, such as repeater fields, are not supported at this time." ([Elementor ACF](https://elementor.com/help/elementor-acf/))

**Registering custom tags** [official]. Third-party tags are registered on the `elementor/dynamic_tags/register` hook via the manager's `register()` method; custom groups via `register_group()`; tags are classes extending `\Elementor\Core\DynamicTags\Tag` implementing `get_name()`, `get_title()`, `get_group()`, `get_categories()`, optional `register_controls()`, and `render()` which "generates the final output and echoes the data to the control". ([Registering dynamic tags](https://developers.elementor.com/docs/managers/registering-dynamic-tags/), [Add new dynamic tag](https://developers.elementor.com/docs/dynamic-tags/add-new-dynamic-tag/))

**⚠️ Poorly documented: storage format.** How a bound dynamic tag is persisted inside the element's data (the internal `__dynamic__` structure) is not documented anywhere on developers.elementor.com. [official, gap]

### 3. Mixing free text + dynamic value in one field

**Replacement, not concatenation** [official]. Applying a dynamic tag switches the field from static to dynamic and the tag's output *replaces* the field's typed value. The official walkthrough: "Click the Dynamic icon in the upper right corner of the field. Select Site Tagline from the dropdown and watch the default Heading text immediately change to reflect your site's tagline." There is no documented mode where both the typed text and the tag output render together. [official, archived]

**Static text around dynamic values: Before / After / Fallback** [official]. The supported way to mix static and dynamic text is the tag's own Advanced settings: "You have the option to add Before, After and Fallback content to each dynamic element... Use the Fallback field to set default content to be used in case the element has no content or does not exist." The same options are documented today for the ACF Field tag's Advanced tab. ([Elementor ACF](https://elementor.com/help/elementor-acf/))

**No inline token / merge-tag syntax** [official absence]. No official document describes an inline `{{token}}` or merge-tag syntax inside a plain text field. The only officially supported escape hatch for "anything that Elementor doesn't provide a dynamic tag for" is the **Shortcode dynamic tag** (Site group): select Shortcode in the dynamic field and enter a WordPress shortcode in its Settings. ([Dynamic shortcode](https://elementor.com/help/dynamic-shortcode-pro/))

**Copy/paste and migration of tagged content between sites** [community-documented problems]. Elementor supports element copy/paste including cross-site (same user session), but dynamic values are bound to their data source and can break on the destination site:

- WordPress.org support: copying elements between sites does not carry image references — "If you copy a page to another site, the image URLs will not be valid on the new site, as they refer to the original site's images." [community] (https://wordpress.org/support/topic/copy-elements-from-one-site-to-another/)
- GitHub issue "Cross-Site Copy-Paste suddenly not working" (reproduced with only Elementor + Elementor Pro and Hello Elementor active). [community] (https://github.com/elementor/elementor/issues/27481)
- Elementor GitHub discussion: "ACF Dynamic Tag Missing" — the ACF Field tag not appearing in the dynamic tags list. [community] (https://github.com/orgs/elementor/discussions/36363)
- Third-party migration blog documenting dynamic tags breaking after site migration. [community, third-party] (https://searchreplaceplugin.com/blog/elementor-dynamic-tags-not-working-after-migration/)

**⚠️ Poorly documented officially:** none of the current official docs describe what happens to a bound dynamic tag when its widget is pasted into a site where the tag's provider (Pro, ACF, custom plugin) or the referenced entity does not exist. The `Fallback` field is documented per-tag, but cross-site paste behavior is not.

### 4. Regeneration / caching

**Default rendering is on the fly; element HTML caching is opt-in and incompatible with dynamic tags** [official]. The Element Caching experiment (inactive by default) stores rendered widget HTML in the database "so the next time the element appears, it is drawn from the database instead of being rerendered" — implying the default is per-request rendering. Crucially: "Element Caching cannot be used on elements that contain dynamic tags or any other type of dynamic information, such as shortcodes, which present custom data to visitors... Activating Element Caching on an element that uses dynamic tags can cause issues with dynamic content." Cache clearing is site-level. ([Element Caching](https://elementor.com/help/element-caching-help/))

**Clear Files & Data (formerly "Regenerate CSS & Data")** [official]. Located at Elementor > Editor > Tools. It clears Elementor's generated files and data and is the prescribed fix when changes/styles do not appear, headers go missing, or custom CSS isn't applied. ([Regenerate CSS & Data](https://elementor.com/help/regenerate-css-data/))

**When it's needed** [official examples]. "My changes do not appear online" lists as first steps "Files or Data Files issues: Go to WP Admin > Elementor > Tools. Click Clear Files & Data", and separately calls out third-party optimizer/cache plugins, server cache, CDN cache, the CSS print method, and the Element Caching experiment as causes of stale output. ([Changes don't appear online](https://elementor.com/help/changes-dont-appear-online/))

**Dynamic tags and page caches** [official]. The Post Time tag listing carries an explicit official warning: "The Post Time may be affected by cache, and in some circumstances, you may need to exclude your page within your cache plugin's settings." ([Dynamic Tags](https://elementor.com/help/dynamic-tags-pro-2/))

**Safe Mode** [official]. Safe Mode loads the editor without third-party plugins, theme code, or experimental features, for administrators only; public visitors continue seeing the live site. It is explicitly scoped to editor loading errors: "It will not fix layout or styling discrepancies on live published pages." ([Safe Mode](https://elementor.com/help/what-is-safe-mode/))

### 5. Dynamic tags: escaping, i18n, preview accuracy

**Escaping** [official — only partially specified]. The only officially documented escaping rule is for the Shortcode dynamic tag: "By default, for security reasons, the generated HTML while using shortcodes is being escaped. If you wish to disable the escaping add the following line to your theme's function.php file: `add_filter( 'elementor_pro/dynamic_tags/shortcode/should_escape', '__return_false' );`" ([Dynamic shortcode](https://elementor.com/help/dynamic-shortcode-pro/)) On the developer side, `render()` simply "generates the final output and echoes the data to the control" — no general escaping contract for tag output is documented. **⚠️ Poorly documented officially.** ([Dynamic tags rendering](https://developers.elementor.com/docs/dynamic-tags/dynamic-tags-rendering/))

**Community reports on escaping behavior** [community]:

- "Strip HTML-code from the dynamic post terms taxonomy" (Post Terms tag renders anchor HTML around terms; users ask how to strip it). (https://github.com/elementor/elementor/issues/8366)
- "Video/Embeds getting stripped out of render when using Dynamic Tags in Text Editor Widget within Single Post template." (https://github.com/elementor/elementor/issues/31651)
- "HTML Tags (example: <br>) Show in SOME Post / Product..." — related to `unfiltered_html` capability/security restrictions. (https://github.com/elementor/elementor/issues/12318)

**i18n — WPML** [official compatibility docs, both vendors].

- Elementor's own help doc: create a *separate* template for the second language and link it to the main-language template (don't use the "+" duplication option); "The conditions must exist only in the main language template"; the secondary-language template must be linked as a translation; the taxonomy the conditions target must also be translated/linked. ([WPML + Theme Builder](https://elementor.com/help/using-elementor-pros-theme-builder-templates-with-wpml/))
- WPML's compatibility hub: WPML translates Elementor pages, headers/footers and Theme Builder templates as their own items; "a language can also get its own template"; unrecognized texts may need registration; for Editor V4, texts inside *global classes* are shared across languages by design and must be moved into element content or local styles to be translatable. ([WPML + Elementor](https://wpml.org/documentation/plugins-compatibility/elementor/))
- Polylang: no official Elementor compatibility page found — **poorly documented**; only WPML is covered.

**Preview accuracy in the editor vs frontend** [official].

- Theme Builder templates apply to many pages at once, so the editor provides "Preview Dynamic Content As" (gear icon > Preview Settings): choose the content type (Post, Page, Media, etc.) and the specific item to preview while designing. [official, archived + current]
- Editor preview and live site can differ legitimately: "Editor/live preview shows draft or unsaved changes only to you... Preview links often contain a token and are not visible to regular visitors." ([Changes don't appear online](https://elementor.com/help/changes-dont-appear-online/))
- To verify which template actually rendered on the front end (versus what the editor previews), the official tool is the Element Debugger front-end bar. ([Elementor Debugger](https://elementor.com/help/elementor-debugger/))

### Poorly documented (explicit)

1. **Conflict resolution between multiple matching Theme Builder templates** — only a publish-time *warning* is documented; the selection rule (specificity / newest-wins) appears only in community sources (Nelio).
2. **Manual ordering / "Saved Conditions" list** — no official doc found describing user-controlled precedence.
3. **On-disk storage format of a bound dynamic tag** — not documented on developers.elementor.com.
4. **General escaping contract for dynamic tag output** — documented only for the Shortcode tag.
5. **Cross-site behavior of pasted dynamic tags** (missing provider or referenced entity on destination) — not officially documented; only community reports.
6. **Polylang** — no official Elementor-side compatibility doc (only WPML).

### Takeaway for this repo

Elementor validates the picker UX the map already fixed (contextual in-field picker, sources grouped as Post/Archive/Site, free text and tag in the same field — exactly what the user's screenshots show) and its **groups × categories** split is the right data model for per-field typing. But its **value-replacement + Before/After/Fallback workaround** is the model to *avoid* for mixed content, and its **undocumented conflict resolution** (community: newest template wins) is the cautionary tale for any rule-based assignment engine.

---

## Verdict for a Next.js + Puck CMS (Root+Version, hardcoded-view fallback)

Grounded in the repo as it stands: `PageRoot`/`PageVersion` with `puckData` JsonB (`prisma/schema.prisma`), the catch-all `src/app/(home)/(routes)/[...slug]/page.tsx` doing page-then-`PostSlugView` fallback, hardcoded views for posts (`PostSlugView`, `BlogView`) and shop (`ShopLanding`, `CategoryView`, `ProductDetailView`), SmartLink as the existing typed-reference precedent, and ADR-0001's `revalidateContent()` route-level revalidation with a 24h ISR backstop on a single instance.

### 1. Assignment model — adopt WordPress's chain + Shopify's explicitness, avoid Elementor's ambiguity

- **Resolve templates as an ordered candidate chain, most-specific first, with the hardcoded view as the mandatory last candidate** (WordPress: `single-{type}-{slug}` → … → `index`, "first matching template file", last element always the fallback). For this repo: explicit per-entity assignment → per-category override → type default template → hardcoded view. The chain makes conflicts structurally impossible — no engine has to *decide* anything.
- **Per-entity override = Shopify's explicit single assignment** (one dropdown per resource, delete falls back to the type default). This fits the already-fixed v1 preference ("default + override per categoria") and scales mechanically to a future per-entity UI.
- **Avoid Elementor's model**: arbitrary include/exclude condition sets with no documented precedence — the official docs only manage a publish-time warning, and the community-documented behavior is "newest template wins", which is invisible to users. The repo's engine can still be *rule-based internally* (map: "motore a regole progettato ora, UI minimale in v1"), but resolution must reduce to a deterministic chain, not a condition-set overlap resolved by timestamp.
- Elementor's two cheap wins: a **publish-time conflict warning** in the admin, and a **debugger-style indicator** of which template rendered a given URL.

### 2. Page types and registration — code-registered, like WordPress candidate generators

- Register page types (post detail, product detail, post-category archive, product-category archive) **in code**, each declaring its candidate chain and its dynamic sources — the WordPress analogue where each query type generates its candidate list, and it matches the repo's "adding a new model via codice è meccanico" constraint. No runtime user-defined types (Webflow/Framer's one-collection-one-template line shows where that ends).
- DB-stored editable templates override the immutable fallback, WordPress block-theme style ("saved customizations overrule any templates in your theme"), and Shopify shows the guard rail: **a template referencing a missing section/renderable must fail loudly or fall back** — SmartLink-style resolution on publish is the precedent.

### 3. Dynamic value sources — typed, with Elementor's groups × categories and Shopify's compatibility matrix

- Adopt Elementor's two orthogonal axes verbatim: **groups** (Post / Archive / Site — where a source appears in the picker) and **categories** (text / image / url / number / color — which fields accept it). An image field filters to image-category sources; a text field to text-category sources. This is exactly "campo tipizzato" from the map, and Elementor is the existence proof it scales to dozens of tags.
- Adopt Shopify's **closed type inventory** discipline: every source declares a type from a fixed list; rendering filters are type-keyed (`metafield_tag`-style), not ad hoc per field.
- Entity sources scoped to the page type's templates; settings sources (siteName, contactEmail, logoUrl, …) available everywhere — matching both the map's fixed preference and Elementor's Post vs Site group split.

### 4. Mixed text + dynamic value — interpolate tokens in free text (Shopify), not value replacement (Elementor)

- **Elementor's replacement model is the documented anti-pattern**: applying a tag wipes the typed value, static text must go into Before/After fields, and "both" never render together — plus community-documented copy/paste breakage when a tagged widget moves to a site lacking the source. Shopify's model is strictly better: free text and dynamic tokens interleave in the same string ("up to 50 dynamic sources" per text setting), stored as an interpolated string.
- For this repo: a text field becomes a string containing typed tokens; image/other non-text fields remain single-source bindings (like Shopify's `image_picker` ← `file_reference`). Token syntax and whether to reuse the automations `{{ }}` engine (`src/modules/automations/lib/interpolate.ts`) is the map's open question — this research takes no side, only notes that Shopify's interpolation-in-string is the proven end-state.
- **Escaping by token type at render time** (Shopify's `_html` opt-in escape-by-default; WordPress's `esc_html__`/type-specific escapers). Elementor's unspecified escaping contract (only the Shortcode tag documents escape-by-default) is the failure mode to avoid: token type must determine escaping, always.
- **Empty source behavior must be defined per type**: Shopify documents "no content will display if the metafield is empty" for connected sources; Webflow conditionals offer typed fallbacks. The spec should state, per source type, what renders when the value is missing (omit, placeholder, empty string).

### 5. Preview — a real sample entity, Shopify-style `view` parameter

- Elementor's "Preview Dynamic Content As" (pick the content type and the specific item) and Shopify's `?view=alternate` (render an alternate template for the same resource without reassigning) converge on the same answer for the map's "preview del canvas con entità di esempio reale scelta dall'utente": the editor previews the template against a chosen real entity, and preview never equals assignment.

### 6. Caching/invalidation — keep ADR-0001's model; never cache rendered template HTML keyed by template alone

- What the platforms do: WordPress renders per request (no page cache in core, invalidation is object-cache-level, page cache is plugin territory). Shopify renders server-side then caches rendered pages ("Shopify caches rendered pages. There's nothing to configure") but **does not document the HTML cache TTL or purge** — an opacity this repo doesn't need. Elementor renders on the fly and its own caching experiment **explicitly cannot cache elements containing dynamic tags** — the clearest statement in this research: caching a rendered dynamic block under a key that ignores the entity produces wrong content.
- For this repo: a dynamic template page is just another ISR route keyed by URL, so the entity is always part of the cache key (the per-entity path). Keep `revalidateContent()` route-level revalidation; add the template surfaces to the switch:
  - **Template publish/edit** → revalidate every route pattern that type governs (the post-detail template → the `blog/[slug]` page pattern and `/blog` segment, exactly like the existing `post` scope) + the home layout if header/footer blocks are referenced.
  - **Entity change** → the existing scopes already cover the entity's own page and aggregates; nothing template-specific is needed because the template is resolved at render time inside the entity's route, not baked into a separate cache entry.
  - The 24h ISR backstop stays as safety net — same role it plays today (ADR-0001).
  - The single Elementor-style trap to design out: if template-rendered blocks ever get an output cache (e.g. `unstable_cache` for expensive sections, as the site-regions update did in ADR-0001), the cache tag must include the entity, not just the template.

### Open question left from the ticket

The ticket asks how each platform resolves conflicts "when multiple rules match" — WordPress (chain, deterministic), Shopify (no rules, explicit assignment) and this repo's model are fully documented, but **Elementor's actual selection rule is not officially documented anywhere**: the official docs cover only a publish-time warning, and "newest template wins" comes from a third-party (Nelio) doc. Any claim about Elementor's exact precedence in the final spec should carry that caveat.
