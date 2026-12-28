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
- [ ] The Puck Home is published, assigned and verified in production before the first removal ships (the ADR-0052 gate).
- [ ] Every file that leaves `public/` has zero references in a source grep; the references outside the Home (shop, navbar, author widget) are migrated to media first (see notes).
- [ ] The Puck Home reproduces the five migrated legacy sections (see notes) before `LegacyHome` and its assets are deleted.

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
