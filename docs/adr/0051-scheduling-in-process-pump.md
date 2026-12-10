# Scheduling runs inside the application process

**Status**: accepted

ADR-0032 accepted the self-hosted container with no platform scheduler, and the scheduled
publication and automation work was pumped by external cron-job.org jobs calling
`/api/scheduler/run/` and `/api/automations/run/`. That made a new Installation depend on a
third-party account, a hand-configured secret header and two jobs that exist only in an operator's
memory. The one image per release (ADR-0036) and the compose contract (ADR-0049) removed the other
per-site setup steps; this decision removes the cron.

A pump inside the application process, started from the Next.js instrumentation hook, runs the
same due-work functions the protected endpoints run — the common scheduler worker, cron-trigger
evaluation, the automation step drain, and terminal-history pruning — every five minutes by
default (`SCHEDULER_PUMP_INTERVAL_MS`). It is on by default, has an immediate first tick, a single
global handle, an `unref`'d timer and per-tick error isolation, and is turned off with
`SCHEDULER_PUMP=off`.

Safety under two overlapping containers is already provided by the scheduler and automation
leases and `FOR UPDATE SKIP LOCKED` claims, so the pump does not assume it is the only process.
Two overlapping ticks could both read the same most recent Run and enqueue a cron Run, so the
evaluator now derives an idempotency key from the scheduled interval window (the computed due
instant), and deduplication blocks a key that already ran; two overlapping ticks collapse into one
Run.

Consequences:

- A new Installation needs no external cron and no third-party scheduling account.
- The default interval is five minutes, matching the cadence of the external cron job it replaces;
  `SCHEDULER_PUMP_INTERVAL_MS` lowers it when a Wait or a cron trigger needs a faster wake-up.
- The protected endpoints stay for a manual trigger and for a deployment that sets
  `SCHEDULER_PUMP=off`; they are no longer required for scheduled work.
- The pump runs in development and production, so a restored production dump must be started with
  `SCHEDULER_PUMP=off` to avoid executing real automations.
- Terminal scheduler and automation history is pruned after a retention window in `Settings`
  (`historyRetentionDays`, 30 days by default), in bounded batches per tick.
- Existing external cron jobs are redundant. They may stay configured until the pump is verified
  in production; the leases make the overlap safe, and they are then removed.

## Considered options

- **Keep the external cron**: no code change, but every Installation needs a third-party account
  and two hand-configured jobs. Rejected for the same reason the compose contract exists.
- **A separate worker container**: a clean process boundary, but a second image or command, a
  second thing to start and monitor, and it does not match the single-image contract. Rejected.
- **A serverless/platform scheduler**: not available on the self-hosted Host, and the deployment
  is deliberately single-instance. Rejected.
- **Run the pump only in production**: development would need its own pump again, and the two
  paths would drift. The same pump runs everywhere, with the environment switch for the one case
  where running it is wrong.

## Links

- Revises [0032](./0032-self-hosted-hetzner-coolify.md): the external cron-job.org jobs are no
  longer required; the pump is in the container.
- Refines [0003](./0003-inhouse-run-engine.md): the in-house engine's pump moves from an external
  endpoint to the application process; the endpoints remain as a manual trigger.
- Follows [0036](./0036-one-image-runtime-configuration.md) and [0049](./0049-compose-file-is-the-installation-contract.md):
  the pump is part of the one image, not a per-Installation object.
- The operating contract: `docs/scheduled-publication.md`, `docs/automations.md` and
  `docs/installations/compose-contract.md`.
