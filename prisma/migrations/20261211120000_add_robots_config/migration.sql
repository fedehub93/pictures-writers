-- The crawl rules become an Installation setting so an admin can edit them
-- without a deploy. Existing Installations inherit `null`, which the renderer
-- reads as the built-in defaults: the same rules the site hardcoded before this
-- ticket, so the served `robots.txt` does not change on upgrade.
ALTER TABLE "Settings" ADD COLUMN "robots" JSONB NOT NULL DEFAULT 'null';
