# 06: Scheduling without an external cron

**What to build:** Scheduled publication and automations run inside the container. A pump starts
with the application, has an immediate tick, an unref'd timer, a single global handle and
per-tick error isolation, and can be switched off with one environment variable. A cron
automation fires at most once per scheduled interval even when two ticks overlap. Terminal
scheduler and automation history is pruned after a retention window held in settings.

**Blocked by:** 03 (The compose contract).

**Status:** done

**Production:** The external cron jobs stay configured until the pump is verified in production
and are then removed; the existing leases make the overlap safe. Retention deletes only terminal
rows older than the window.

- [x] A scheduled post publishes within the pump interval with no external job configured.
- [x] An automation with a wait resumes and completes across ticks.
- [x] Two concurrent ticks enqueue one cron run, not two.
- [x] A failing tick is logged and the next tick still runs.
- [x] The pump can be turned off by environment, and the protected endpoints keep working for a manual trigger.
- [x] Terminal history older than the retention window is deleted in bounded batches, and the window is editable in settings.
- [x] Documentation that instructs the operator to configure an external cron is rewritten.

## Comments

**2026-12-09 - `d0275492`**

Landed the in-process pump:

- `src/instrumentation.ts` starts `src/modules/scheduler/server/pump.ts` on every Node runtime
  start. It is on by default and turned off with `SCHEDULER_PUMP=off` (also `false`, `0`, `no`,
  case-insensitive). The interval is `SCHEDULER_PUMP_INTERVAL_MS`, five minutes by default, the
  same cadence as the external cron job it replaces. It has an
  immediate first tick, one global timer handle, an `unref`'d timer and per-tick error isolation
  (`[scheduler:pump]`).
- Each tick runs `runScheduledActions`, `enqueueDueCronAutomations`, `pumpDueAutomations` and
  `pruneTerminalHistory`. A cron-evaluation failure is logged and does not stop the step drain.
- Cron runs now carry an idempotency key derived from the computed due instant, and
  `enqueueRun(..., dedupe: "any")` blocks a key that already ran. Two overlapping ticks enqueue
  one Run even if the first has finished. Retention keeps the most recent Run per Automation so
  pruning cannot reset a long cron interval.
- `Settings.historyRetentionDays` (default 30) ships with its migration and is editable from the
  main settings page and `PATCH /api/settings`. Terminal `ScheduledAction` and `AutomationRun`
  rows older than the window are deleted in batches of 500 per table per tick; non-terminal rows
  are never touched, and deleting a Run cascades to its Steps.
- The protected `/api/scheduler/run/` and `/api/automations/run/` endpoints are unchanged and
  still work for a manual trigger. `docker-compose.yml` passes `SCHEDULER_PUMP` and
  `SCHEDULER_PUMP_INTERVAL_MS`; both are documented in `installation.env.example` and the compose
  contract.
- Documentation rewritten: `docs/scheduled-publication.md`, `docs/automations.md`, the compose
  contract, `AGENTS.md`, the self-hosting runbook and appendices, and the marketing email map.
  ADR-0051 records the decision and revises ADR-0032 and ADR-0003.

Verification:

- `npm run lint` - 0 errors, 247 pre-existing warnings.
- `npm run typecheck` - pass.
- `npm run test:run` - 311 files, 2,762 tests passed.
- `npm run check:doc-citations` - 105 docs, 0 broken citations.
- `npm run build:agent` - pass; the migration applied to the agent database and the production
  build completed.
- New coverage: the pump timer (immediate/interval, single start, error isolation, environment
  switch), `runPumpTick` publishing a due post and resuming a Wait across ticks, overlapping cron
  ticks enqueueing one Run, retention deleting only old terminal rows in bounded batches while
  keeping the latest Run per Automation, and the settings API accepting/rejecting the window.
