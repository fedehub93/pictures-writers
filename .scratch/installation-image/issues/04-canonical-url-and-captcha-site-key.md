# 04: The canonical URL and the captcha site key come from the server at render

**What to build:** Every per-Installation value the browser needs is resolved on the server
during render. The canonical URL comes from Installation settings; browser code uses relative
URLs so the tRPC and auth clients work on any domain. The captcha site key stops being inlined
at build and reaches the form helper as a prop. A guard test fails when a per-Installation
public environment variable reappears.

**Blocked by:** None (can start immediately).

**Status:** done

**Production:** The canonical URL must already be recorded in production's settings before this
deploys; if it is empty, absolute links in emails and checkouts break. Set `RECAPTCHA_SITE_KEY`
(the server-side value) in build and runtime scope alongside the old
`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, which is no longer read; without it the prerendered pages keep a
missing key until their next revalidation. Undo by reverting the deploy and restoring the old
variable.

- [x] No per-Installation value is read from a public environment variable, and the guard test proves it.
- [x] Password-reset emails, email links, checkout return URLs and the media address check use the recorded canonical URL.
- [x] The captcha site key is resolved on the server and passed to the form helper; a missing value degrades, never throws. The same prop path is what the shop will use later.
- [x] Settings reads are memoised per request; they are called several times per render today and the cold render must not pay for it.
- [x] Two domains served by the same build emit their own absolute URLs.

## Comments

**2026-12-04 - `2e2b09a4`**

The canonical origin is now `getCanonicalUrl()`, which normalises `Settings.siteUrl` and returns
`null` before it is recorded. Password-reset links keep Better Auth's path/query but take that
origin; invitation, free-download, attachment and unsubscribe links, both checkout return URLs and
the media address check read it too. `getSettings` is wrapped in React `cache`, and it normalises
`siteUrl` and `siteShopUrl` so a trailing slash cannot produce `//`.

Browser clients use relative URLs: the tRPC client calls `/api/trpc`, Better Auth uses its default
same-origin `/api/auth`, the admin draft link and the editor's internal-link detection use the
current origin, and the SEO form lost its environment placeholder.

The captcha site key is read on the server in the public layout and passed through
`RecaptchaSiteKeyProvider`; every form helper receives the value as an argument. A missing or empty
key returns `null` without throwing, and the page still renders.

The guard test `no-public-installation-env.test.ts` scans `src`, `scripts`, the workflows, the
Dockerfile, the compose files and the Next config. It fails on any `NEXT_PUBLIC_*` except the
Stripe publishable key, which is allowlisted until its Integration
(`.scratch/stripe-integration/spec.md`); that spec owns removing the allowlist when it removes
the variable.

Verification: `npm run lint` - 0 errors, 247 pre-existing warnings; `npm run typecheck` - pass;
`npm run test:run` - 308 files, 2,737 tests passed; `npm run build:agent` - production build
succeeded; `npm run check:doc-citations` - 103 docs, 0 broken citations. No browser probe ran: the
change is server-side resolution and prop plumbing, covered by the DB-backed email, checkout-source,
address-check and captcha helper tests.

Checkbox 1 is ticked with that Stripe exception: the two values this ticket owns are gone from the
public environment, and the guard fails on any new one.
