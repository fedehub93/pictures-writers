# 11: The brand leaves the code

**What to build:** The brand assets leave the public directory, the brand redirects move to the
proxy and are then removed from the application config, the remaining defaults become neutral,
and CI fails when the old brand reappears in source, schema, public assets or the config.

**Blocked by:** 09 (Installation identity in settings), 10 (sitemap and llms are generated).

**Status:** ready-for-agent

**Production:** The riskiest ticket of the block. Each removal ships only after its replacement
is live and verified, and a removal never merges with its replacement in the same deploy. Undo by
reverting the deploy, which restores the assets and the redirects.

- [ ] No brand file remains in the public directory; the logo is served from media.
- [ ] The redirects are served by the proxy before they are removed from the application config.
- [ ] Settings defaults and structured data carry no brand.
- [ ] A CI guard fails when the brand string appears in source, schema, public assets or the config.
- [ ] The first Installation renders identical metadata, sitemap and llms from the database.
