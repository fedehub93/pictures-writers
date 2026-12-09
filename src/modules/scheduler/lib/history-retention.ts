import "server-only";

import {
  AutomationRunStatus,
} from "@/generated/prisma";
import { getSettings } from "@/data/settings";
import { db } from "@/shared/lib/db";

import { HISTORY_PRUNE_BATCH_SIZE } from "../constants";
import {
  DEFAULT_HISTORY_RETENTION_DAYS,
  parseHistoryRetentionDays,
} from "./retention-policy";
import { TERMINAL_ACTION_STATUSES } from "./scheduled-action-repository";

/**
 * The retention window, read from the Installation's settings. A missing or
 * unreadable value falls back to the default so a broken setting can never stop
 * the pump from pruning.
 */
export async function getHistoryRetentionDays(): Promise<number> {
  try {
    const settings = await getSettings();
    return (
      parseHistoryRetentionDays(settings.historyRetentionDays) ??
      DEFAULT_HISTORY_RETENTION_DAYS
    );
  } catch {
    return DEFAULT_HISTORY_RETENTION_DAYS;
  }
}

export interface PruneTerminalHistoryInput {
  now?: Date;
  retentionDays?: number;
  /** Rows deleted per table in this call. */
  batchSize?: number;
}

export interface PruneTerminalHistoryResult {
  schedulerActions: number;
  automationRuns: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const TERMINAL_RUN_STATUSES = [
  AutomationRunStatus.COMPLETED,
  AutomationRunStatus.FAILED,
  AutomationRunStatus.CANCELED,
];

/**
 * Delete one bounded batch of terminal scheduler and automation history older
 * than the retention window.
 *
 * A row is old when the instant it reached its terminal state is before the
 * cutoff: `executedAt`/`canceledAt` for a ScheduledAction, `endedAt` for a Run,
 * with `updatedAt` as the fallback for a row that never wrote one. Deleting a
 * Run cascades to its Steps. Non-terminal rows are never touched, so an in-flight
 * publication or a Run sleeping on a Wait survives.
 */
export async function pruneTerminalHistory(
  input: PruneTerminalHistoryInput = {},
): Promise<PruneTerminalHistoryResult> {
  const now = input.now ?? new Date();
  const retentionDays =
    input.retentionDays ?? (await getHistoryRetentionDays());
  const batchSize = Math.max(
    1,
    Math.floor(input.batchSize ?? HISTORY_PRUNE_BATCH_SIZE),
  );
  const cutoff = new Date(now.getTime() - retentionDays * DAY_MS);

  const staleActions = await db.scheduledAction.findMany({
    where: {
      status: { in: TERMINAL_ACTION_STATUSES },
      OR: [
        { executedAt: { lt: cutoff } },
        { executedAt: null, canceledAt: { lt: cutoff } },
        { executedAt: null, canceledAt: null, updatedAt: { lt: cutoff } },
      ],
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: batchSize,
  });

  let schedulerActions = 0;
  if (staleActions.length > 0) {
    const deleted = await db.scheduledAction.deleteMany({
      where: { id: { in: staleActions.map((action) => action.id) } },
    });
    schedulerActions = deleted.count;
  }

  // A cron trigger is due relative to its Automation's most recent Run. Keep
  // that one row per Automation even when it is terminal and old, or pruning a
  // run older than a long interval would reset the base and fire the trigger
  // again on the next tick.
  const latestRuns = await db.automationRun.findMany({
    distinct: ["automationId"],
    orderBy: [{ automationId: "asc" }, { startedAt: "desc" }],
    select: { id: true },
  });
  const latestRunIds = latestRuns.map((run) => run.id);

  const staleRuns = await db.automationRun.findMany({
    where: {
      status: { in: TERMINAL_RUN_STATUSES },
      id: { notIn: latestRunIds },
      OR: [
        { endedAt: { lt: cutoff } },
        { endedAt: null, updatedAt: { lt: cutoff } },
      ],
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: batchSize,
  });

  let automationRuns = 0;
  if (staleRuns.length > 0) {
    const deleted = await db.automationRun.deleteMany({
      where: { id: { in: staleRuns.map((run) => run.id) } },
    });
    automationRuns = deleted.count;
  }

  return { schedulerActions, automationRuns };
}
