# 12: A second Installation, ready for a customer

**What to build:** A second Installation runs on the same Host from the same image: its own
database and role, its own media volume, its own compose project and its own domain. Its
backoffice is created through first run, its shop through its own Stripe Integration, and neither
site sees the other's data or brand.

**Blocked by:** 02 (A release image that starts), 03 (The compose contract), 05 (First run), 11
(The brand leaves the code).

**Status:** ready-for-agent

**Production:** None; the existing application is untouched. Undo by removing the stack and its
database.

- [ ] The two stacks run the same image tag and neither can read the other's database.
- [ ] Each site serves its own name, canonical URL, robots, sitemap and llms.
- [ ] The second Installation's backoffice is created from the browser with no SQL.
- [ ] Checkout works on the second Installation with keys set only in its backoffice.
- [ ] The procedure is written as a runbook, including the case of a second Host.
