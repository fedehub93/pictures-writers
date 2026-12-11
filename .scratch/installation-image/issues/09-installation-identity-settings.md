# 09: Installation identity in settings

**What to build:** Contact email, locale, default country, the organisation data used by
structured data, and the logo become Installation settings, seeded from the current constants
for the first Installation. The application reads the settings instead of the constants.

**Blocked by:** None (can start immediately).

**Status:** done

**Production:** Additive. The fields are seeded by a migration before anything reads them, so
the rendered site is unchanged until a value is edited.

- [x] A migration adds the fields, seeded with the first Installation's current values.
- [x] The backoffice edits contact email, locale, default country, organisation name, founder and address, and the logo through the media library.
- [x] Structured data, the metadata language and the contact address used in emails and llms files read the settings.
- [x] A fresh Installation shows neutral values and no trace of the first customer.

## Comments

**2026-12-11 - `4e4a2cdb`, `7917b066`**

The Installation identity is now data. `Settings` gains `contactEmail`, `locale`,
`defaultCountry`, `organizationName`, `organizationFounder`, `organizationFoundingDate`,
`organizationAddress`; `logoUrl` already existed and is now chosen from the media library
instead of typed as a URL. Two migrations add and seed the fields.

- **Backoffice.** A new `/admin/settings/identity` page edits the contact email, locale,
  default country, organisation name, founder, founding date, address and logo. The logo
  picker opens the existing `selectMedia` modal; the General page no longer edits a logo URL.
  The settings API validates every field through `src/shared/lib/site-identity.ts`, which also
  owns the BCP 47 locale canonicalization, the ISO country normalization and the field limits
  shared with the form.
- **Rendering.** `(home)/layout.tsx` sets `lang` from the locale, and the Organization and
  WebSite JSON-LD read the settings: name, logo, contact email, available language, address,
  country, founder and founding date. `head-metadata.ts`, `content-metadata.ts` and the product
  metadata read the Open Graph locale from settings; the post, page and product SEO builders
  seed `ogTwitterLocale` from it too. Blog posting, product, course and event JSON-LD take the
  publisher/organizer name, logo, language and country from settings. The public contact links
  in the sidebar, contact section, newsletter widget and both subscription pages read
  `contactEmail`; `CONTACT_EMAIL` is deleted. Email reply-to already came from
  `EmailSetting.emailResponse`, the backoffice field for it, so no code-owned contact address
  remains in a mail path.
- **Fresh Installation.** The migrations only `UPDATE` rows that exist when they run, so a
  database created after them has no seeded identity; the new columns stay `NULL` and the
  renderers omit what is absent. A fresh locale falls back to `en-US` (html `lang="en"`,
  `og:locale="en_US"`), and no JSON-LD is emitted before a site name and canonical URL exist.
- **Scope.** The hardcoded `llms.txt` body copy and the `Pictures Writers` defaults in
  `getSettings()` are ticket 10 and ticket 11 respectively. This ticket removes the identity
  constants they replace and keeps the first Installation's rendered output unchanged.

Migration check (scratch database on the test container, `localhost:5433`, both migrations held
out and then applied): two pre-migration `Settings` rows were seeded - one shaped like the first
Installation (`siteName = "Pictures Writers"`, no logo) and one with no site name and a custom
logo. After migration the first row carried `support@mail.pictureswriters.com`, `it-IT`, `IT`,
`Pictures Writers`, `Federico Verrengia`, `2023` and `/logo.png`; the second kept its custom
logo, inherited the shared contact/locale/country/founder/founding-date seed and left
`organizationName` empty. The migrations invented no row. Every pre-existing row gets the seed
because this block ships before a second Installation exists; a fresh database has no row to
seed.

Verification:

- `npm run lint` - 0 errors, 244 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run test:run` - 323 files, 2,923 tests passed.
- `npm run build:agent` - pass; the route table lists `ƒ /admin/settings/identity`.
- `npm run check:doc-citations` - 105 docs, 0 broken citations.
- New coverage: the identity parsers normalize email, locale, country and text; the settings
  API saves normalized identity values, clears fields with empty strings and rejects an invalid
  email, locale or country without writing; the Organization and WebSite JSON-LD publish the
  configured identity and omit fields a fresh Installation has not recorded.
