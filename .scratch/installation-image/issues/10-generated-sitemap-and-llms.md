# 10: sitemap and llms are generated

**What to build:** The sitemap contains only published content and no brand paths. `llms.txt` and
`llms-full.txt` are generated from settings and published content, with the hardcoded brand copy
replaced by generated sections. There is no editor and no free-text field in this block.

**Blocked by:** 09 (Installation identity in settings), 01 (Spike — build against a disposable
database).

**Status:** ready-for-agent

**Production:** Behaviour-preserving for the first Installation when the identity seeded by 09
matches the current constants. Compare the three files before and after the deploy.

- [ ] The sitemap lists published posts, pages, products and categories, and nothing unpublished.
- [ ] Both llms files carry the Installation's own name, description and links.
- [ ] No brand string, contact address or brand-specific path is left in the generators.
- [ ] All three are served at request time and reflect a publish without a deploy.
