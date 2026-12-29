# 17: Sidebar widget block

Parent: the [spec](../spec.md) (source: the legacy-parity review after tickets 09–15, 2026-12-29).

**What to build:** a Widget sidebar block that lets an editor keep the legacy post sidebar on a Page template without hard-coding it. The block lives in the template palette only and has no content fields — only the shared style and animation fields every block has. It renders the enabled `POST_SIDEBAR` widgets in their editorial `sort` order through the same widget components the legacy post sidebar uses (search box, posts, category, products, socials), wrapped by default in the legacy sticky container (`offsetTop` 100, `offsetBottom` 20). On a post detail template the widget-post filter receives the viewed post's categories; other templates render the widgets without a post-category context. The public render queries the enabled widgets on the server and renders nothing when there are none. The canvas previews the enabled widgets from a server snapshot passed through Puck metadata (the collection-preview pattern, no browser fetch) and keeps a selectable marker when there are none. The legacy post sidebar and post template code stay untouched.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] The block is offered in the template palette only, has style and animation fields and no content fields
- [x] On a public template page the block renders every enabled `POST_SIDEBAR` widget in `sort` order using the legacy widget components, with the sticky wrapper by default, and renders nothing when no widget is enabled
- [x] The widget-post filter uses the viewed post's categories on a post detail template and the sample post's categories in the canvas; other templates render without post context
- [x] The canvas previews the enabled widgets from a server snapshot in Puck metadata with no browser query, and shows a selectable marker when none are enabled
- [x] The legacy sidebar/post template and the existing Widget model and data are untouched
- [x] Lint, typecheck and the full suite are green

## Comments

**2026-12-29 — landed in `59f7e320`** (`feat(templates): add the Widget sidebar block`, branch `master`).

What landed, per the ticket's scope:

- **Widget sidebar block** (`src/puck/blocks/WidgetSidebar/`): a template-only Block with only the shared style and animation fields, registered in the template editor palette and the public render config but not the page/region palettes. It renders the enabled `POST_SIDEBAR` widgets in editorial `sort` order through the legacy widget components (search box, posts, category, products, socials), wrapped by default in a sticky root with the legacy `offsetTop` 100 / `offsetBottom` 20 values. On the public template page the server component queries the enabled widgets and renders nothing when there are none.
- **Post-category context**: `renderTemplatePage` accepts the viewed post's categories and forwards them in Puck metadata on a post detail template (the archive and product routes pass none); the builder sample carries the sample post's categories for the canvas and leaves them null on other page types. The widget-post current-category filter uses them; other templates render widgets without post context.
- **Canvas snapshot**: the template builder loads the enabled widgets once server-side (summarily resolved to widget view data) and passes them through the collections metadata snapshot (`sidebarWidgets`), the collection-preview pattern with no browser query. The canvas shows a selectable marker when no widget is enabled, and keeps the sticky wrapper markup.
- **Legacy untouched**: the legacy post sidebar, post template, legacy widget components, shared sticky wrapper, Widget model and widget data are unchanged. The public block renders the legacy widget components directly; the canvas uses matching pure data views extracted from the same markup.
- **Tests**: block suite (palette restriction, fields, order, sticky offsets, public omission, canvas marker, metadata snapshot preview); route-level suite for enabled/disabled ordering, viewed-post category filter, empty public omission, archive templates without post context and category/product/social widgets; builder metadata and sample tests for the sidebar snapshot and post categories; animation/inline-root registration cases.

**Code review (two-axis, standards + spec).** Closed findings: restored the legacy widget components and shared sticky wrapper to HEAD and made the public block render the legacy components directly, with a block-local sticky root for the block root/selection contract; restored the `€` price labels and the webinar `availableSeats` gate (matching legacy markup); reused the domain product-type guards; shared the view item types instead of redeclaring them; fixed the vacuous canvas-marker assertion. Remaining judgement calls: the canvas data views duplicate legacy widget markup by design so the legacy files stay untouched; `sticky?: boolean` remains an unexposed default-true prop.

**Verification output.** `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` → 114 docs (1 untracked), 0 broken citations; `npm run test:run` → 396 files, 3808 tests, 0 failures; `npm run build:agent` compiled successfully with migrations up to date (only the pre-existing `.media-storage` trace warning). Pre-existing modified `docs/marketing/README.md`, `docs/marketing/email/newsletter.md`, untracked `.scratch/security/` and `docs/marketing/strategy/piano-ripresa-2027.md` were left untouched.
