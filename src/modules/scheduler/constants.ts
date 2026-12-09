export const SCHEDULER_BATCH_SIZE = 50;

/** How many records the dashboard's scheduled-content widget lists at once. */
export const DASHBOARD_LIST_LIMIT = 6;

/**
 * Environment switch for the in-process pump. It is on by default and turned
 * off with `SCHEDULER_PUMP=off`, for a deployment that would rather trigger the
 * protected endpoints from outside the container.
 */
export const PUMP_ENV_VAR = "SCHEDULER_PUMP";

/** Interval of the in-process pump, in milliseconds. Five minutes, matching the
 * cadence of the external cron job it replaces. */
export const PUMP_DEFAULT_INTERVAL_MS = 300_000;

/** Environment override for the pump interval, in milliseconds. */
export const PUMP_INTERVAL_ENV_VAR = "SCHEDULER_PUMP_INTERVAL_MS";

/** How many terminal history rows one prune deletes per table per tick. */
export const HISTORY_PRUNE_BATCH_SIZE = 500;

/**
 * Header used by the external cron trigger to authenticate against the
 * scheduler run endpoint.
 */
export const SECRET_HEADER = "x-scheduled-publication-secret";

/**
 * Lease duration in milliseconds. A worker must complete the action or
 * refresh the lease within this window; otherwise another worker can reclaim
 * the action.
 */
export const SCHEDULER_LEASE_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Maximum number of execution attempts before an action is marked FAILED.
 */
export const SCHEDULER_MAX_ATTEMPTS = 3;

/**
 * Backoff delay in milliseconds between retries.
 */
export const SCHEDULER_RETRY_DELAY_MS = 5 * 60 * 1000; // 5 minutes

export const SCHEDULER_ACTION_TYPES = {
  PUBLISH_POST: "PUBLISH_POST",
  SEND_EMAIL: "SEND_EMAIL",
} as const;

export type SchedulerActionType =
  (typeof SCHEDULER_ACTION_TYPES)[keyof typeof SCHEDULER_ACTION_TYPES];

export const SCHEDULER_TARGET_TYPES = {
  POST_ROOT: "POST_ROOT",
  EMAIL_SINGLE_SEND: "EMAIL_SINGLE_SEND",
} as const;

export type SchedulerTargetType =
  (typeof SCHEDULER_TARGET_TYPES)[keyof typeof SCHEDULER_TARGET_TYPES];

export const SCHEDULER_STATUSES = {
  SCHEDULED: "SCHEDULED",
  PROCESSING: "PROCESSING",
  RETRY_WAIT: "RETRY_WAIT",
  SUCCEEDED: "SUCCEEDED",
  FAILED: "FAILED",
  CANCELED: "CANCELED",
} as const;

export type SchedulerStatus =
  (typeof SCHEDULER_STATUSES)[keyof typeof SCHEDULER_STATUSES];

/**
 * Error thrown by scheduler handlers to communicate the outcome of an
 * execution attempt.
 */
export class ScheduledActionHandlerError extends Error {
  constructor(
    message: string,
    public readonly transient: boolean,
  ) {
    super(message);
  }
}
