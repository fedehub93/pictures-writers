# 04: Cutover, environment removal and documentation

**What to build:** The production Installation moves from the Stripe environment variables to the
Integration without a window of broken checkout, and no document or build file still carries a
Stripe environment value. The old module-scope Stripe client is gone once neither route imports
it. The cutover is executed and verified on a staging copy before the variables are removed, and
the rollback is the previous deploy.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] The Integration is seeded in the running Installation with the live publishable key, secret key and webhook secret, and reports ready.
- [ ] On a staging copy, a test purchase completes: the session is created, the redirect lands on the confirmation page, exactly one `Purchase` is written, one confirmation email arrives, and the Stripe dashboard shows the webhook delivered.
- [ ] `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` are removed from the deployment environment and from every document that lists them: the environment appendix, the operations runbook, the Stripe troubleshooting section, the analysis and deploy documents, and the Dockerfile draft appendix.
- [ ] The old module-scope Stripe client is deleted now that neither the checkout nor the webhook imports it; no client is constructed at module load anywhere.
- [ ] The build script's build-only Stripe placeholder and the Dockerfile's build-only Stripe value are gone.
- [ ] Documents that describe the shop as "hosted + embedded" are corrected to hosted-only: the analysis, the step-by-step guide, the final checklist and the test/verification document.
- [ ] The guard test fails on any `NEXT_PUBLIC_*` with no exception, and no Stripe value is read from the environment anywhere in shipped source.
- [ ] ADR 0023 and ADR 0031 are amended: public readiness includes the presence of required credentials, and no per-Installation `NEXT_PUBLIC_*` value remains.
- [ ] The runbook documents the ordered cutover and the rollback: restore the previous deploy and the environment values.
- [ ] Automated checks pass: lint, typecheck, the test suite, the agent build and the documentation citations.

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
