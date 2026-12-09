# Automations runtime

This document describes how the Automations engine is executed at runtime, and how to run it in development and production.

## Overview

An Automation is authored on the canvas, published as a frozen snapshot, and executed as durable **Runs** and per-node **Steps** stored in the database. Triggers (manual, cron, webhook, internal events) only **enqueue** a Run; a single worker, the **pump**, actually executes the Steps.

The pump:

1. evaluates cron triggers and enqueues any that are due (published Automations only), then
2. claims and executes due Steps until nothing is due, honouring leases, retries, waits and the execution guard.

Because `runDueAutomations` snapshots the due set before executing, the pump calls it repeatedly within one invocation so a linear chain is not limited to one node per tick. A `Wait` parks its Step with a `resumeAt`; the Run stays `RUNNING` and "sleeps as rows" until the pump sees it again.

A cron automation is deduplicated by an idempotency key derived from its scheduled interval window, so two ticks that overlap enqueue one Run, not two.

## The in-process pump

Scheduled publication and automations run **inside the application container**. `src/instrumentation.ts` starts the pump when the server boots; no external cron is needed.

- It is **on by default**. Turn it off with `SCHEDULER_PUMP=off` if you would rather trigger the protected endpoints from outside the container.
- The default interval is five minutes, matching the external cron job it replaces; change it with `SCHEDULER_PUMP_INTERVAL_MS` (milliseconds).
- Each tick runs the scheduler worker, cron-trigger evaluation, the automation step drain and terminal-history pruning.
- A failed tick is logged (`[scheduler:pump]`) and the next tick still runs.

The pump does not assume it is the only process: Steps are claimed with a lease and email sends are idempotent per `(runId, stepId)`, so two overlapping containers never double-execute a Step. The same leases and `FOR UPDATE SKIP LOCKED` claims make an external trigger safe too.

## Endpoint

- **URL**: `POST <canonical URL>/api/automations/run/`
- **Required header**: `x-scheduled-publication-secret` (same secret as the scheduler endpoint)
- **Response**: JSON with `batches`, `processed`, `succeeded`, `failed`, `skipped`, and `cron.fired`.

Requests without the header, or with a mismatched value, receive `401 Unauthorized`. A failure evaluating cron triggers is logged (`[AUTOMATIONS_CRON]`) but does not stop already-enqueued Steps from draining. Infrastructure failures return `500 Internal Server Error`.

The endpoint remains available for a manual trigger (and for a deployment that turned the pump off). It is not required for scheduled work.

## Development

There is no separate development pump any more: `next dev` starts the same in-process pump when the server boots. It evaluates cron triggers and drains due Steps on an interval (default `300000` ms, five minutes).

- Disable it with `SCHEDULER_PUMP=off`.
- Change the interval with `SCHEDULER_PUMP_INTERVAL_MS` (milliseconds).

This makes manual "Run now", cron and webhook flows execute locally without a separate process.

## "Run now"

The admin "Run now" action enqueues a manual Run and then triggers one immediate drain, so a test flow executes without waiting for the next tick. A flow that reaches a `Wait` stops there and stays `RUNNING` (expected); subsequent pumps resume it when its `resumeAt` is due.

Calling the pump from more than one place is safe: Steps are claimed with a lease and email sends are idempotent per `(runId, stepId)`, so concurrent pumps never double-execute a Step.
