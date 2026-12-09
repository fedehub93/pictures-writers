-- The in-process pump prunes terminal scheduler and automation history so the
-- tables do not grow forever. Existing installations inherit the 30-day default
-- without a data migration; the value is editable from the backoffice. Keep this
-- literal equal to DEFAULT_HISTORY_RETENTION_DAYS in
-- src/modules/scheduler/lib/retention-policy.ts.
ALTER TABLE "Settings" ADD COLUMN "historyRetentionDays" INTEGER NOT NULL DEFAULT 30;
