# Scheduled publication

This document describes how blog Posts and newsletters are published on a schedule.

## Overview

Editors can schedule a `DRAFT` or `CHANGED` Post for future publication. The Post moves to the `SCHEDULED` status and is published automatically when the scheduled time is reached. Newsletter single sends can be scheduled the same way.

Scheduled work runs **inside the application container**. A pump started from the Next.js instrumentation hook evaluates cron triggers, drains due automation Steps and runs the common scheduler worker on an interval, so a new Installation needs no external cron and no third-party account. The pump is the same due-work path the protected endpoints call; the endpoints remain for a manual trigger.

## The in-process pump

- It starts with the application (`src/instrumentation.ts`) and is **on by default**.
- Each tick runs, in order: the scheduler worker (due `ScheduledAction` rows), cron-trigger evaluation, the automation step drain, then terminal-history pruning.
- It has an immediate first tick, a private global handle so a second start is a no-op, an `unref`'d timer, and per-tick error isolation: a failed tick is logged as `[scheduler:pump]` and the next tick still runs.
- The default interval is five minutes, matching the external cron job it replaces; change it with `SCHEDULER_PUMP_INTERVAL_MS` (milliseconds).
- Turn it off with `SCHEDULER_PUMP=off`. The protected endpoints keep working for a manual trigger, or for a deployment that would rather call them from outside the container.

Safety under two overlapping containers is provided by the existing leases and `FOR UPDATE SKIP LOCKED` claims: the pump does not assume it is the only process. A cron automation is additionally deduplicated by an idempotency key derived from its scheduled interval window, so two ticks that overlap enqueue one Run, not two.

## Endpoint

- **URL**: `POST <canonical URL>/api/scheduler/run/`
- **Required header**: `x-scheduled-publication-secret`
- **Response**: JSON with the number of processed, succeeded, failed, and skipped actions, plus per-action details.

The endpoint compares the value of the `x-scheduled-publication-secret` header with the `SCHEDULED_PUBLICATION_SECRET` environment variable. Requests without the header, or with a mismatched value, receive `401 Unauthorized`. Infrastructure failures return `500 Internal Server Error`. A successful run returns `200 OK` even when individual actions fail.

Publishing a Post revalidates the affected public routes on demand (`revalidatePath`, see ADR-0001). No full rebuild is triggered: content changes propagate from the running container, and the 24h ISR backstop is only a safety net.

## One worker, many items

The pump does **not** create one timer per item. It polls the application on an interval. The application stores all scheduled publication instructions as `ScheduledAction` rows in the database. The common worker processes due actions in a bounded batch, claiming each one with a lease so concurrent invocations cannot double-publish.

## Batch limits

Each tick processes at most `SCHEDULER_BATCH_SIZE` (currently `50`) due actions. If more actions are due, they are picked up by subsequent ticks. This keeps each tick short and lets the action lease reclaim unfinished work on the next tick.

## Retention

Terminal scheduler and automation history is pruned by the pump after a window held in the Installation's settings. The window is **History retention (days)** on the main settings page, 30 days by default. Completed, failed and canceled `ScheduledAction` rows and `AutomationRun` rows (with their Steps) older than the window are deleted in bounded batches of `HISTORY_PRUNE_BATCH_SIZE` per table per tick. Non-terminal rows are never touched, so an in-flight publication or a Run sleeping on a Wait survives.

## Failure handling

- A failure for one action does not block other actions in the same run.
- **Transient** errors (provider outages, temporary infrastructure issues) leave the action `RETRY_WAIT` with exponential backoff; it is retried on a later tick.
- **Permanent** errors (validation failures, invalid state) mark the action `FAILED`. The affected Post stays `SCHEDULED` and is shown in the admin list as overdue so editors can review and reschedule or unschedule it. Published posts are never reverted.
- Technical error details are logged server-side (`lastError`). No `FAILED` content status is introduced.

## Security

- The secret is stored only in deployment environment variables.
- It is not embedded in the URL, exposed to browser code, or committed to the repository.
- Rotate the secret through deployment configuration if it is ever compromised.

## Cutover from the legacy scheduler

Older releases used a legacy scheduler driven by a Post's `scheduledAt` field, plus an email-specific scheduled-job endpoint. Both have been removed: the common worker is now the **only** runtime processing path, and scheduling state lives on the Post's current version (`PostVersion.status = SCHEDULED`, `scheduledAt`, `preSchedulingStatus`). The `ScheduledAction` targets the `PostRoot`; the worker resolves the root's current version at execution time.

Operators who upgraded from a release that stored scheduled posts without a backing `ScheduledAction` should run the one-time backfill and verification:

1. `runSchedulerCutoverBackfill()` — materializes every scheduled Post version as an active `ScheduledAction`. It is idempotent and safe to run repeatedly; it loops until the backlog is exhausted.
2. `verifySchedulerCutover()` — read-only report that flags scheduled versions without an active action, active actions whose root's current version is not `SCHEDULED`, and duplicate active actions for one root. It also reports the preserved terminal (succeeded / failed / canceled) history.
