# 10: sitemap and llms are generated

**What to build:** The sitemap contains only published content and no brand paths. `llms.txt` and
`llms-full.txt` are generated from settings and published content, with the hardcoded brand copy
replaced by generated sections. There is no editor and no free-text field in this block.

**Blocked by:** 09 (Installation identity in settings), 01 (Spike — build against a disposable
database).

**Status:** done

**Production:** Behaviour-preserving for the first Installation when the identity seeded by 09
matches the current constants. Compare the three files before and after the deploy.

- [x] The sitemap lists published posts, pages, products and categories, and nothing unpublished.
- [x] Both llms files carry the Installation's own name, description and links.
- [x] No brand string, contact address or brand-specific path is left in the generators.
- [x] All three are served at request time and reflect a publish without a deploy.

## Comments

**2026-12-11 - `9b0f5af7`**

The three discovery files are now generated from the Installation's database.

- **Sitemap.** `src/app/sitemap.ts` keeps only the platform's own listings (`/`, `/blog/`,
  `/shop/`) as fixed entries; the deleted `/about/`, `/contatti/`,
  `/feedback-gratuito-sceneggiatura/` and `/policy/` entries now appear only if a published Page
  has that slug. Published Pages joined posts, products, blog categories, tags and product
  categories. A category or tag is listed only when a live version belongs to it (the relation is
  filtered through `liveForRoot`, so a category attached only to a draft revision of a live post
  stays out), and products and their categories are derived from one query so a product with no
  category is skipped instead of emitting an `undefined` segment. URLs are de-duplicated at the end
  so a Page reusing a platform slug cannot double an entry. Canonical-suppressed content stays
  excluded, as before.
- **llms.** `src/lib/llms.ts` reads name, description, contact email, canonical URL and shop URL
  from settings and lists published Pages, Posts and Products. `llms.txt` is the summary (site,
  pages, products, contact); `llms-full.txt` adds the blog, the price and the product FAQs. The
  hardcoded "Pictures Writers" copy, the Double View description, the Italian fallback
  description, the fixed paths and the contact address are gone. Section labels are neutral
  English, because there is no editor and no free-text field; the content itself is the
  Installation's. `llms.txt` omits every link while the canonical URL is not recorded.
- **Request time.** `sitemap.ts` and both `llms` route handlers export `force-dynamic` and set a
  revalidating `Cache-Control`, like `robots.txt`. `revalidateContent()` no longer calls
  `revalidatePath("/sitemap.xml")` (a no-op on a dynamic route), and the Bootstrap test no longer
  expects it. ADR-0001 and the two ADR-0036 revisions record the request-time scope.
- **Docs.** The spike report, release-image, compose-contract, self-hosting guides and the AI-SEO
  note were corrected: the sitemap and both llms files are no longer build-time artefacts, and the
  build-time Prisma readers list no longer names the sitemap.
- **Production note still open.** The deployment comparison of the three files is not run from this
  session. The sitemap assumes the four removed brand paths are published Page rows in the first
  Installation (the release-image rehearsal recorded 4 pages); if one is not, it disappears from
  the sitemap after this deploy and should be added back as a Page.

Verification:

- `npm run lint` - 0 errors, 244 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run test:run` - 326 files, 2,935 tests passed.
- `npm run build:agent` - pass; the route table lists `ƒ /sitemap.xml`, `ƒ /llms.txt` and
  `ƒ /llms-full.txt`.
- `npm run check:doc-citations` - 105 docs, 0 broken citations.
- New coverage: the sitemap lists published posts, pages, products, blog categories/tags and
  product categories and omits drafts, canonical pages, categories attached only to a draft
  revision and uncategorised products; a publish between two calls appears without a rebuild; both
  llms files carry the configured name, description, contact and links, omit unpublished content
  and uncategorised products, include product FAQs in the full file, and reflect a publication or
  a settings edit between two calls.
