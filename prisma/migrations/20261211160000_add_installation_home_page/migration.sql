-- The Home becomes a normal Page the Installation references (ADR-0052).
--
-- The reference is optional: NULL means the Installation has not adopted an
-- editorial Home yet and `/` keeps rendering the legacy fallback. It is
-- unique, so a Page can be at most one Installation's Home, and RESTRICT, so
-- the database refuses to delete the Page while it is the front page.
--
-- This is an additive migration: existing rows stay NULL and keep their
-- current Home.
ALTER TABLE "Settings" ADD COLUMN "homePageId" TEXT;

CREATE UNIQUE INDEX "Settings_homePageId_key" ON "Settings"("homePageId");

ALTER TABLE "Settings"
  ADD CONSTRAINT "Settings_homePageId_fkey"
  FOREIGN KEY ("homePageId") REFERENCES "PageRoot"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
