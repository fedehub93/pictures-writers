# 08: robots.txt is configured, not hand-written

**What to build:** An admin edits the crawl rules from a validated form: disallow rules, the AI
crawler policy, the sitemap switch and an optional extra block. The extra block is parsed on
save and rejected if it contains anything outside the robots grammar. The served file is
generated at request time from Installation settings.

**Blocked by:** 01 (Spike — build against a disposable database).

**Status:** ready-for-agent

**Production:** Additive. The form seeds the rules that are hardcoded today, so the served file
is unchanged on the first save.

- [ ] The form seeds today's rules, and saving them unchanged produces the same file.
- [ ] An invalid extra block is rejected naming the offending line; a valid one is appended.
- [ ] The AI crawler policy defaults to the crawlers allowed today and is editable.
- [ ] The file is generated per request and reflects a settings change without a deploy.
