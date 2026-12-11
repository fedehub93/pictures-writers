-- The Installation's public identity becomes data: the contact address, the
-- metadata language, the default country, the organisation structured data
-- publishes, and the logo.
--
-- Existing rows are seeded with the constants the application carried, so the
-- first Installation renders the same identity after the upgrade. A fresh
-- Installation has no row at this point; its identity starts empty and is
-- recorded from the backoffice, so it inherits no trace of the first customer.
ALTER TABLE "Settings"
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "locale" TEXT,
  ADD COLUMN "defaultCountry" TEXT,
  ADD COLUMN "organizationName" TEXT,
  ADD COLUMN "organizationFounder" TEXT,
  ADD COLUMN "organizationAddress" TEXT;

UPDATE "Settings"
SET
  "contactEmail" = COALESCE("contactEmail", 'support@mail.pictureswriters.com'),
  "locale" = COALESCE("locale", 'it-IT'),
  "defaultCountry" = COALESCE("defaultCountry", 'IT'),
  "organizationName" = COALESCE("organizationName", "siteName"),
  "organizationFounder" = COALESCE("organizationFounder", 'Federico Verrengia'),
  -- The site served `/logo.png` from the public directory; recording it here
  -- lets structured data read the logo from settings before the asset moves.
  "logoUrl" = COALESCE("logoUrl", '/logo.png');
