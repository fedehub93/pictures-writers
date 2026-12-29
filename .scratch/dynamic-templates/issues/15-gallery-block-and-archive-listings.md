# 15: Gallery block and archive listings

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the whole-list renderings no token can express. The product gallery as a dedicated server block in the Post body / `LatestPostsServer` pattern — freely positionable in a product template, rendering the gallery in editorial order with the block's own empty state when there is none. The archive templates' listings through the **existing collection blocks** (the `LatestPosts`/`Reviews` family and their index/render/server + metadata-preview pattern), driven by the page's category context so a post category archive lists that category's posts and a product category archive lists that category's products — wired within that established pattern, no new block grammar.

**Blocked by:** 12 (Hydrate pass, dispatcher and Post body block), 13 (Source inventory and canvas sample entity).

**Status:** ready-for-agent

- [ ] A product template renders the full gallery in editorial order via the gallery block, with a graceful empty state
- [ ] An archive template lists the category's entities through the collection blocks, driven by the page's category context
- [ ] The canvas previews the gallery and the listing against the sample entity
- [ ] Lint, typecheck and the test suite are green
