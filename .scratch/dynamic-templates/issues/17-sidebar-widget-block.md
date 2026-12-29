# 17: Sidebar widget block

Parent: the [spec](../spec.md) (source: the legacy-parity review after tickets 09–15, 2026-12-29).

**What to build:** a Widget sidebar block that lets an editor keep the legacy post sidebar on a Page template without hard-coding it. The block lives in the template palette only and has no content fields — only the shared style and animation fields every block has. It renders the enabled `POST_SIDEBAR` widgets in their editorial `sort` order through the same widget components the legacy post sidebar uses (search box, posts, category, products, socials), wrapped by default in the legacy sticky container (`offsetTop` 100, `offsetBottom` 20). On a post detail template the widget-post filter receives the viewed post's categories; other templates render the widgets without a post-category context. The public render queries the enabled widgets on the server and renders nothing when there are none. The canvas previews the enabled widgets from a server snapshot passed through Puck metadata (the collection-preview pattern, no browser fetch) and keeps a selectable marker when there are none. The legacy post sidebar and post template code stay untouched.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The block is offered in the template palette only, has style and animation fields and no content fields
- [ ] On a public template page the block renders every enabled `POST_SIDEBAR` widget in `sort` order using the legacy widget components, with the sticky wrapper by default, and renders nothing when no widget is enabled
- [ ] The widget-post filter uses the viewed post's categories on a post detail template and the sample post's categories in the canvas; other templates render without post context
- [ ] The canvas previews the enabled widgets from a server snapshot in Puck metadata with no browser query, and shows a selectable marker when none are enabled
- [ ] The legacy sidebar/post template and the existing Widget model and data are untouched
- [ ] Lint, typecheck and the full suite are green
