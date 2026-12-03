# 09: Installation identity in settings

**What to build:** Contact email, locale, default country, the organisation data used by
structured data, and the logo become Installation settings, seeded from the current constants
for the first Installation. The application reads the settings instead of the constants.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Production:** Additive. The fields are seeded by a migration before anything reads them, so
the rendered site is unchanged until a value is edited.

- [ ] A migration adds the fields, seeded with the first Installation's current values.
- [ ] The backoffice edits contact email, locale, default country, organisation name, founder and address, and the logo through the media library.
- [ ] Structured data, the metadata language and the contact address used in emails and llms files read the settings.
- [ ] A fresh Installation shows neutral values and no trace of the first customer.
