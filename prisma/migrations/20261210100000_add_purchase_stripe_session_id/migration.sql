-- Expand-only: the Stripe Checkout session id is the webhook's idempotency
-- key. Existing purchases keep a null value, and PostgreSQL allows many nulls
-- in a unique index, so a rolling replacement is safe.
ALTER TABLE "Purchase" ADD COLUMN "stripeSessionId" TEXT;

CREATE UNIQUE INDEX "Purchase_stripeSessionId_key" ON "Purchase"("stripeSessionId");
