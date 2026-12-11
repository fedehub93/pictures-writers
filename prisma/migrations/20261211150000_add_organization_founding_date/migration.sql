-- The organisation's structured data carried a hardcoded founding year. It
-- becomes part of the identity so the first Installation keeps the value it
-- published and a fresh Installation starts with none.
ALTER TABLE "Settings" ADD COLUMN "organizationFoundingDate" TEXT;

UPDATE "Settings"
SET "organizationFoundingDate" = COALESCE("organizationFoundingDate", '2023');
