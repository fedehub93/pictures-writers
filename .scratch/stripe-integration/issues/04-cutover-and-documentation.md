# 04: Cutover, environment removal and documentation

**What to build:** The production Installation moves from the Stripe environment variables to the
Integration without a window of broken checkout, and no document or build file still carries a
Stripe environment value. The old module-scope Stripe client is gone once neither route imports
it. The cutover is executed and verified on a staging copy before the variables are removed, and
the rollback is the previous deploy.

**Blocked by:** 02, 03

**Status:** `done` (manual cutover pending on the operator)

- [ ] The Integration is seeded in the running Installation with the live publishable key, secret key and webhook secret, and reports ready.
- [ ] On a staging copy, a test purchase completes: the session is created, the redirect lands on the confirmation page, exactly one `Purchase` is written, one confirmation email arrives, and the Stripe dashboard shows the webhook delivered.
- [ ] `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` are removed from the deployment environment and from every document that lists them: the environment appendix, the operations runbook, the Stripe troubleshooting section, the analysis and deploy documents, and the Dockerfile draft appendix.
- [x] The old module-scope Stripe client is deleted now that neither the checkout nor the webhook imports it; no client is constructed at module load anywhere.
- [x] The build script's build-only Stripe placeholder and the Dockerfile's build-only Stripe value are gone.
- [x] Documents that describe the shop as "hosted + embedded" are corrected to hosted-only: the analysis, the step-by-step guide, the final checklist and the test/verification document.
- [x] The guard test fails on any `NEXT_PUBLIC_*` with no exception, and no Stripe value is read from the environment anywhere in shipped source.
- [x] ADR 0023 and ADR 0031 are amended: public readiness includes the presence of required credentials, and no per-Installation `NEXT_PUBLIC_*` value remains.
- [x] The runbook documents the ordered cutover and the rollback: restore the previous deploy and the environment values.
- [x] Automated checks pass: lint, typecheck, the test suite, the agent build and the documentation citations.

## Production

The manual cutover is an operator step: seed, deploy, verify, then remove the variables. It cannot
be fully performed from the repository, so the manual cutover checkbox stays unticked until the
operator runs it. A rollback is the previous deploy plus the restored environment values.

## Notes

This is the only ticket that removes behaviour from a live site: until it runs, the variables stay
in place as dead configuration. Nothing is deleted from Stripe's dashboard; only the source of the
values moves into the database.

The old client and the build placeholders are removed here, not earlier, because the checkout and
the webhook migrate in separate tickets and either one still importing the old module would break
the build.

## Comments

**2026-12-10 — landed in `2516383d..8c0dc8dc`.**

- Deleted `src/lib/stripe.ts`, the last module-scope Stripe client: neither route imports it, so no
  client is constructed at module load anywhere.
- Removed the build-only Stripe placeholder from `scripts/build-agent.mjs` and `STRIPE_API_KEY`
  from the Dockerfile builder; the auth placeholders are the only ones left.
- The environment guard rejects any `NEXT_PUBLIC_*` (no allowlist) and any `STRIPE_API_KEY`,
  `STRIPE_WEBHOOK_SECRET` or `STRIPE_PUBLISHABLE_KEY` name in shipped source, with positive
  fixtures covering `process.env.X`, `process.env["X"]`, destructuring and a copied `env.X`.
- Removed the three variables from `appendice-a` (the table replaced by an Integration note, plus
  the example block and the common-errors row), `01-analisi-e-piano`, `04-deploy-applicazione`,
  `appendice-b`, `release-image`, the disposable-build spike record and `AGENTS.md`'s public-env
  rule. The operations runbook, the troubleshooting section and the integrations runbook point at
  the Integration instead.
- `docs/integrations-runbook.md` gains the ordered cutover (seed in the running Installation →
  deploy → staging test purchase → remove the variables) and the rollback (previous image tag plus
  the restored environment values).
- The shop is hosted-only in the analysis, step-by-step, final checklist and test/verification
  documents. reCAPTCHA stays a server-read variable and is described as such; it is not part of
  this cutover.
- ADR 0023 and ADR 0031 record that no per-Installation `NEXT_PUBLIC_*` remains and that public
  readiness includes the presence of the stored credentials; ADR 0036 gains a revision note
  retiring the `NEXT_PUBLIC_*` names in its problem statement.
- Verification: `npm run lint` 0 errors (244 pre-existing warnings); `npm run typecheck` clean;
  `npm run test:run` 319 files / 2876 tests passed; `npm run build:agent` succeeded;
  `npm run check:doc-citations` 105 docs, 0 broken citations.
- The first three checklist items stay unticked: they are the production seed, the staging test
  purchase and the removal of the three variables from the Coolify environment. The repository
  side of the removal is complete; the environment removal rides the documented operator cutover.

**2026-12-11 — staging verification deferred.**

There is no staging copy today and the programme has never had one. The test purchase and the
environment removal are deferred to `.scratch/installation-image/issues/12-second-installation.md`:
the second Installation is the staging copy, and its checklist already requires checkout to work
with the keys set only in its backoffice. Until then the three environment values stay in Coolify
as dead configuration — the new code never reads them — and the three checklist items stay open.

