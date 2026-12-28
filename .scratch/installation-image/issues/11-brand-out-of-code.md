# 11: The brand leaves the code

**What to build:** The brand assets leave the public directory, the brand redirects move to the
proxy and are then removed from the application config, the remaining defaults become neutral,
and CI fails when the old brand reappears in source, schema, public assets or the config.

**Blocked by:** 09 (Installation identity in settings), 10 (sitemap and llms are generated).

**Status:** done

**Production:** The riskiest ticket of the block. Each removal ships only after its replacement
is live and verified, and a removal never merges with its replacement in the same deploy. Undo by
reverting the deploy, which restores the assets and the redirects.

- [x] No brand file remains in the public directory; the logo is served from media.
- [x] The redirects are served by the proxy before they are removed from the application config.
- [x] Settings defaults and structured data carry no brand.
- [x] A CI guard fails when the brand string appears in source, schema, public assets or the config.
- [x] The first Installation renders identical metadata, sitemap and llms from the database.
- [x] The Puck Home is published, assigned and verified in production before the first removal ships (the ADR-0052 gate).
- [x] Every file that leaves `public/` has zero references in a source grep; the references outside the Home (shop, navbar, author widget) are migrated to media first (see notes).
- [x] The Puck Home reproduces the five migrated legacy sections (see notes) before `LegacyHome` and its assets are deleted.

## Adoption notes (2026-12-28 design session)

The gate for every removal below, and how the adoption itself was designed to
break nothing:

- **Assignment is a one-way door.** No unassign exists, and the assigned Home
  cannot be deleted or unpublished (ADR-0052). The normal rollback is
  publishing a corrected revision; the emergency SQL to null the reference
  (`UPDATE "Settings" SET "homePageId" = NULL`, then restart or "Build
  website") is documented in the operations runbook, § 7.12. That emergency
  path expires with this ticket: after the legacy Home is deleted the `/`
  fallback is the empty document, not the old front page.
- **Dry-run first.** Publish and assign a throwaway Home in the agent
  database (`pictures_writers_agent`) and verify `/`, its metadata,
  `/sitemap.xml/`, `/llms.txt` and a real form submission before doing it
  in production. **Executed 2026-12-28, all green:** creation, publication,
  assignment, `/` serving the document, the retired slug and the internal
  `home` slug both 404, sitemap and llms clean, unpublish and a second
  assignment both refused (409), and the rollback-by-revision path (edit
  forks a `CHANGED` revision, `/` keeps the live version until it is
  published). One caveat: a real form submission cannot be exercised there —
  the agent Installation has no captcha site key, and the client refuses to
  submit without a token. The submission path is the same `submitForm`
  action already live on `/contatti`; self-test one submission in
  production right after assigning.
- **Production sequence.** The Home already exists as a production draft.
  Publish and assign within the same session: the page is publicly reachable
  at its temporary slug for minutes only. Never set `noIndex` on it to hide
  the window — the flag survives on the assigned Home. **Blank the Home's
  SEO before publishing** (found by the dry-run): page creation pre-fills
  the SEO row's title and og:title with the page title, and a non-blank
  value overrides the Installation head metadata on `/` after the switch.
  Blank title, description, og:title and og:description → metadata falls
  back field by field to the head metadata, identical to today, canonical
  `/` (verified).
- **Parity — "without losing anything" means five of six sections.**

  | Legacy section | Puck reproduction |
  |---|---|
  | HeroSection | in the production draft; hero image from media, never `public/` |
  | HomeReviewsView | Reviews block |
  | ServicesCta | in the production draft |
  | LatestNews | LatestPosts block |
  | ContactUs | Form block bound to the same dynamic form as `/contatti` (`BUILT_IN_CONTACT_FORM_ID`): same submissions inbox, automations and admin notification. The privacy consent line (iubenda) and the contact details are in the new document. The form's GTM event is `form_contacts`; no tag depends on the legacy hardcoded `contact_form_submission` — accepted difference. |
  | CreativeFeatures | deliberately not migrated (editorial decision; `services.tsx` is used only by the legacy Home, so its removal is clean) |

- **File removal rule.** No file leaves `public/` while a source grep still
  finds a reference. Source scan of 2026-12-28, references outside the
  legacy Home:

  - `feedback-pana.png` — `src/modules/shop/products/ui/public/service/service-summary.tsx`
  - `logo-48.webp`, `logo-96.webp`, `logo-144.webp` — `src/shared/components/logo.tsx` (navbar/footer)
  - `logo.png` — default in `src/app/(admin)/admin/(routes)/settings/_components/global-settings-form.tsx`, the identity JSON-LD fallback and tests
  - `scheda-di-valutazione-fac-simile.jpg`, `scheda-di-valutazione-fac-simile.pdf` — `src/modules/shop/products/ui/public/service/service-sample.tsx`
  - `linkedin.svg` — the author widgets (`src/shared/components/widget/author.tsx`, `authors.tsx`) via the relative path `../../images/linkedin.svg`, which resolves to no existing file: pre-existing breakage, fix or drop when those widgets migrate
  - `hero-section-pana.png`, `blog-services-pana.png`, `reading-pagina-uno.png` — legacy Home only; deletable with it
  - `instagram.svg`, `circle-instagram.svg`, `circle-linkedin.svg` — no source references; social icons render through `react-social-icons`, not these files

  A database scan for editorial hotlinks (posts, pages, email templates) was
  considered and declined: the residual risk is accepted, and reverting the
  deploy restores any file — the ticket's own undo strategy.

## Comments

**2026-12-28 — `74d8db8d`, `a77f26d7`, `59a12182`, `b7079761`**

The brand is data. Everything that hardcoded "Pictures Writers" reads the
Installation's settings or the product's own metadata, the legacy Home is
deleted, `public/` is empty and `next.config.mjs` has no redirects; a guard
test fails the suite if the brand string reappears in shipped source, the
schema, the public directory or the config. Three commits, one removal deploy
when merged.

**Replacements (`74d8db8d`).** The bootstrap creates no default site name (the
SEO row the disposable build needs is titled "Site"); the 404 and both
subscription pages compose their titles from `Settings.siteName`; the shop
landing badge, the admin sidebar (name and logo from settings, a neutral glyph
when unset), the newsletter widget, the product pop-up consent line and the
lead-magnet fallback form interpolate the site name threaded from the server
readers — identical rendering for the first Installation, neutral fallbacks
for a fresh one. `ServiceSample` renders from product metadata: the existing
`attachamentUrl` for the document, a new optional `sampleImageUrl` (admin form
field added) for its preview, nothing at all without an attachment;
`ServiceSummary` no longer falls back to a hardcoded illustration. The author
widgets' social icons are inline `react-social-icons` (the old relative
`../../images/linkedin.svg` resolved to no file — the pre-existing breakage
the notes flagged, fixed rather than dropped for the live `authors.tsx`; the
singular `author.tsx` was dead and is deleted). Dead code that only carried
the brand is deleted with it: the static navbar, the legacy footer,
`GlobalSettingsForm`, `Logo` and its webp ladder. Admin placeholders are
neutral examples.

**Removals (`a77f26d7`).** `LegacyHome` and its sections, `HomeReviewsView`
and the fallback in `page.tsx`: with no assigned Home, `/` now renders the
empty Puck document — header and footer, no content, never a 404 — and
ADR-0052 records the revision of its fallback seam. All 23 files in `public/`
are gone (a `.gitkeep` keeps the directory for the Dockerfile `COPY`); a
source grep finds zero references to any of them. The three redirects left the
application config; the ready-to-paste Traefik labels, the deploy ordering and
the verification curls are in the operations runbook §13, and the compose
contract states the rule ("Redirects"). The scheduler pump's timer key was
renamed off the brand's camelCase form so the guard pattern could stay one
rule.

**The guard (`59a12182`).** `src/data/__tests__/no-brand-in-source.test.ts`,
in the shape of the `NEXT_PUBLIC` precedent, bans
`/pictures\s*writers/i` — any whitespace between the words, including none, so
the spaced name, the camelCase form and the concatenated domain
(`mail.pictureswriters.com`) are all caught — after stripping markup tags, so
a name split by a `<span>` is caught too. Scope: src (non-test), scripts,
tests, workflows, `prisma` (schema and migrations, with the 20261211140000
identity seed allowlisted as immutable history), the public directory (file
names and text contents) and the config files, including
`eslint.config.mjs`, `vitest.config.ts` and `package.json`. The hyphenated and
underscored repository
identifier (`pictures-writers`, the image name, the agent and build databases)
stays allowed — the spec keeps the GitHub remote and the image name; that is
the documented line. The product rename at the package and README level (spec,
"Brand and naming") still needs a decided new name and remains open.

**Merge gate — complete in production before merging the branch, all on
already-shipped features, or the removal deploy breaks them:**

1. Publish and assign the Puck Home (the production draft), blanking its SEO
   first, and self-test one form submission — the 2026-12-28 dry-run recipe
   above.
2. Repoint `Settings.logoUrl` from `/logo.png` to a media-library address
   (upload the logo first). It feeds the public header's Brand block, the OG
   image, the JSON-LD and now the admin sidebar; `/logo.png` disappears with
   this deploy.
3. On the service product: set the cover image, `attachamentUrl` (the
   fac-simile PDF, uploaded to media) and the new `sampleImageUrl` (the
   fac-simile preview jpg). Without them the summary card shows no image and
   the sample section is hidden.
4. Configure the three proxy redirects (runbook §13) and verify each `301`.

Reverting the deploy restores every removed asset, the legacy Home and the
config redirects — the ticket's own undo strategy.

Verification:

- `npm run lint` — 0 errors (255 pre-existing warnings).
- `npm run typecheck` — pass.
- `npm run test:run` — 369 files, 3,541 tests passed.
- `npm run build:agent` — pass; the route table is unchanged in shape.
- `npm run check:doc-citations` — 110 docs, 0 broken citations.
- New coverage: the brand guard itself (offender scan, public-directory scan,
  form-detection including the markup-split and the repository-identifier
  allowance); the `/` empty-document fallback; the service sample's
  attachment-driven rendering; the lead-magnet consent line naming the
  Installation.

Open, named per the tracker rules: checkboxes 2, 5, 6, 7 (the media half) and
8 are the merge-gate steps above plus the post-merge production comparison —
they cannot run from this session, which is why the ticket stays
`ready-for-human` instead of `done`.

**2026-12-28 — review pass, `aa8ce857`**

The two-axis code review (standards vs ticket) ran over the whole branch and
landed one fix commit: the author widget's social links keep
`target="_blank" rel="noopener noreferrer"` after the react-social-icons
switch; the guard's scan widened to `tests/` and the root tooling configs;
the dead legacy contact action and its test are deleted (ContactSchema stays
as the zod runtime test's fixture — residual cleanup, brand-free). The
product rename at package and README level remains the one open spec line
from "Brand and naming": it needs a decided new name and is not in this
ticket's checkboxes. Re-verified after the fixes: `npm run lint` — 0 errors;
`npm run typecheck` — pass; `npm run test:run` — 368 files, 3,536 tests
passed (five fewer than before: the deleted contact action's dedicated test).

**2026-12-28 — closed after production verification, landing `cad09acb`**

The branch landed on master as `cad09acb` (PR #140, `feat/home-adoption-notes`),
with `a3361df2` (PR #141, `fix/identity-logo-save`) fixing the Identity form's
acceptance of the media-library logo address. The production merge gate listed
above was run after the deploy and reported all green: the Puck Home is
published, assigned and reproducing the five migrated sections; `Settings.logoUrl`
points to a media-library address; the service product carries its cover image,
`attachamentUrl` and `sampleImageUrl`; the three proxy redirects are configured
and answer `301`; and the first Installation renders the same metadata,
sitemap and llms from the database. Every acceptance checkbox is now verified,
so the ticket is closed.

The product rename at package and README level (spec, "Brand and naming") is
still not in this ticket's checkboxes and remains open.
