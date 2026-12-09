import "server-only";

import { enqueueDueCronAutomations } from "@/modules/automations/lib/automation-triggers";
import { pumpDueAutomations } from "@/modules/automations/server/automation-runtime";
import { getSiteTimeZone } from "@/modules/automations/server/site-time-zone";

import {
  PUMP_DEFAULT_INTERVAL_MS,
  PUMP_ENV_VAR,
  PUMP_INTERVAL_ENV_VAR,
} from "../constants";
import { pruneTerminalHistory } from "../lib/history-retention";
import { runScheduledActions } from "../lib/scheduler-runner";

/**
 * The recurring pump, inside the application process.
 *
 * It is the development pump promoted to production: scheduled publication and
 * automations must run without an external cron. Each tick runs the same
 * due-work functions the protected endpoints run — the common scheduler worker,
 * cron-trigger evaluation, the automation step drain — and prunes terminal
 * history. It is started from `src/instrumentation.ts` and is on by default;
 * `SCHEDULER_PUMP=off` turns it off for a deployment that would rather call the
 * protected endpoints from outside the container.
 *
 * Two overlapping containers are already safe: the scheduler and the automation
 * runtime claim work with leases and `FOR UPDATE SKIP LOCKED`, and a cron run is
 * deduplicated by the scheduled interval window. The pump therefore does not
 * assume it is the only process.
 */

const TIMER_KEY = "__picturesWritersSchedulerPump";

type GlobalWithTimer = typeof globalThis & {
  [TIMER_KEY]?: ReturnType<typeof setInterval>;
};

export interface PumpTickInput {
  now?: Date;
  /** Site IANA time zone; read from settings when omitted. */
  timeZone?: string;
  /** Overrides the retention window held in settings (test seam). */
  retentionDays?: number;
  /** Rows pruned per table in this tick (test seam). */
  pruneBatchSize?: number;
}

/**
 * One pump tick. Kept separate from the timer so a test can run a tick against
 * seeded rows without starting an interval.
 */
export async function runPumpTick(input: PumpTickInput = {}): Promise<void> {
  const now = input.now ?? new Date();
  const timeZone = input.timeZone ?? (await getSiteTimeZone());

  await runScheduledActions({ now });

  // Trigger evaluation and step execution are independent: a failure to
  // evaluate cron triggers must not stop already-enqueued Runs from draining.
  await enqueueDueCronAutomations({ timeZone, now }).catch((error) => {
    console.error("[scheduler:pump:cron]", error);
  });
  await pumpDueAutomations({ timeZone, now });

  await pruneTerminalHistory({
    now,
    retentionDays: input.retentionDays,
    batchSize: input.pruneBatchSize,
  });
}

export interface SchedulerPumpOptions {
  /** Overrides the configured interval (test seam). */
  intervalMs?: number;
  /** Test seam: work performed on each tick; defaults to `runPumpTick`. */
  run?: () => Promise<void>;
}

const DISABLED_PUMP_VALUES = new Set(["off", "false", "0", "no"]);

export function isPumpEnabled(): boolean {
  const value = process.env[PUMP_ENV_VAR]?.trim().toLowerCase();

  return value === undefined || !DISABLED_PUMP_VALUES.has(value);
}

export function resolvePumpIntervalMs(): number {
  const raw = Number(process.env[PUMP_INTERVAL_ENV_VAR]);
  return Number.isFinite(raw) && raw > 0 ? raw : PUMP_DEFAULT_INTERVAL_MS;
}

export function startSchedulerPump(
  options: SchedulerPumpOptions = {},
): ReturnType<typeof setInterval> | null {
  const globalObject = globalThis as GlobalWithTimer;

  if (globalObject[TIMER_KEY]) {
    return null;
  }

  const run = options.run ?? (() => runPumpTick());
  const intervalMs = options.intervalMs ?? resolvePumpIntervalMs();

  const tick = () => {
    void run().catch((error) => {
      console.error("[scheduler:pump]", error);
    });
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  globalObject[TIMER_KEY] = timer;
  tick();

  return timer;
}

export function stopSchedulerPump(): void {
  const globalObject = globalThis as GlobalWithTimer;
  const timer = globalObject[TIMER_KEY];

  if (timer) {
    clearInterval(timer);
    delete globalObject[TIMER_KEY];
  }
}
