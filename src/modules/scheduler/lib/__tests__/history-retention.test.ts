import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  AutomationRunStatus,
  AutomationStatus,
  ScheduledActionStatus,
  ScheduledActionType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import { getSettings } from "@/data/settings";
import { enqueueDueCronAutomations } from "@/modules/automations/lib/automation-triggers";

import {
  getHistoryRetentionDays,
  pruneTerminalHistory,
} from "../history-retention";
import { DEFAULT_HISTORY_RETENTION_DAYS } from "../retention-policy";

const NOW = new Date("2026-12-09T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY_MS);
}

async function createAction(
  overrides: Partial<{
    status: ScheduledActionStatus;
    executedAt: Date | null;
    canceledAt: Date | null;
    plannedAt: Date;
  }> = {},
) {
  return db.scheduledAction.create({
    data: {
      type: ScheduledActionType.PUBLISH_POST,
      targetType: "POST_ROOT",
      targetId: randomUUID(),
      plannedAt: overrides.plannedAt ?? daysAgo(40),
      timezone: "UTC",
      idempotencyKey: randomUUID(),
      status: overrides.status ?? ScheduledActionStatus.SUCCEEDED,
      executedAt: overrides.executedAt ?? daysAgo(40),
      canceledAt: overrides.canceledAt ?? null,
    },
  });
}

async function createRun(
  status: AutomationRunStatus,
  endedAt: Date | null,
  withStep = false,
  options: { automationId?: string; startedAt?: Date } = {},
) {
  const automationId =
    options.automationId ??
    (
      await db.automation.create({
        data: { name: `Retention ${randomUUID()}` },
      })
    ).id;

  const run = await db.automationRun.create({
    data: {
      automationId,
      triggerType: "manual",
      graph: { nodes: [], connections: [] },
      status,
      startedAt: options.startedAt ?? NOW,
      endedAt,
    },
  });

  if (withStep) {
    await db.automationRunStep.create({
      data: { runId: run.id, nodeId: "end", seq: 1 },
    });
  }

  return run;
}

describe("pruneTerminalHistory", () => {
  beforeEach(async () => {
    await db.scheduledAction.deleteMany({});
    await db.automationRunStep.deleteMany({});
    await db.automationRun.deleteMany({});
    await db.automation.deleteMany({});
  });

  afterEach(async () => {
    await db.scheduledAction.deleteMany({});
    await db.automationRunStep.deleteMany({});
    await db.automationRun.deleteMany({});
    await db.automation.deleteMany({});
  });

  it("deletes terminal history older than the window and keeps the rest", async () => {
    await createAction({ executedAt: daysAgo(40) });
    await createAction({
      status: ScheduledActionStatus.FAILED,
      executedAt: daysAgo(31),
    });
    await createAction({
      status: ScheduledActionStatus.CANCELED,
      executedAt: null,
      canceledAt: daysAgo(35),
    });
    const recent = await createAction({ executedAt: daysAgo(5) });
    const pending = await createAction({
      status: ScheduledActionStatus.SCHEDULED,
      executedAt: null,
      plannedAt: daysAgo(40),
    });

    const retentionAutomation = await db.automation.create({
      data: { name: `Retention ${randomUUID()}` },
    });
    const oldRun = await createRun(
      AutomationRunStatus.COMPLETED,
      daysAgo(40),
      true,
      { automationId: retentionAutomation.id, startedAt: daysAgo(41) },
    );
    const newerRun = await createRun(
      AutomationRunStatus.COMPLETED,
      daysAgo(10),
      false,
      { automationId: retentionAutomation.id, startedAt: daysAgo(11) },
    );
    const recentRun = await createRun(AutomationRunStatus.FAILED, daysAgo(5));
    const running = await createRun(AutomationRunStatus.RUNNING, null);

    const result = await pruneTerminalHistory({
      now: NOW,
      retentionDays: 30,
      batchSize: 100,
    });

    expect(result).toEqual({ schedulerActions: 3, automationRuns: 1 });

    const remainingActions = await db.scheduledAction.findMany({
      select: { id: true },
    });
    expect(remainingActions.map((action) => action.id).sort()).toEqual(
      [recent.id, pending.id].sort(),
    );

    const remainingRuns = await db.automationRun.findMany({
      select: { id: true },
    });
    expect(remainingRuns.map((run) => run.id).sort()).toEqual(
      [newerRun.id, recentRun.id, running.id].sort(),
    );

    await expect(
      db.automationRunStep.count({ where: { runId: oldRun.id } }),
    ).resolves.toBe(0);
  });

  it("deletes in bounded batches across calls", async () => {
    for (let index = 0; index < 3; index++) {
      await createAction({ executedAt: daysAgo(40 + index) });
    }

    const first = await pruneTerminalHistory({
      now: NOW,
      retentionDays: 30,
      batchSize: 2,
    });
    expect(first.schedulerActions).toBe(2);
    await expect(db.scheduledAction.count()).resolves.toBe(1);

    const second = await pruneTerminalHistory({
      now: NOW,
      retentionDays: 30,
      batchSize: 2,
    });
    expect(second.schedulerActions).toBe(1);
    await expect(db.scheduledAction.count()).resolves.toBe(0);
  });

  it("keeps the most recent Run per automation so a cron interval base survives", async () => {
    const automation = await db.automation.create({
      data: { name: `Cron ${randomUUID()}` },
    });
    const olderRun = await createRun(
      AutomationRunStatus.COMPLETED,
      daysAgo(80),
      false,
      { automationId: automation.id, startedAt: daysAgo(81) },
    );
    const latestRun = await createRun(
      AutomationRunStatus.COMPLETED,
      daysAgo(40),
      false,
      { automationId: automation.id, startedAt: daysAgo(41) },
    );

    const result = await pruneTerminalHistory({
      now: NOW,
      retentionDays: 30,
      batchSize: 100,
    });

    expect(result.automationRuns).toBe(1);

    const remaining = await db.automationRun.findMany({
      where: { automationId: automation.id },
      select: { id: true },
    });
    expect(remaining.map((run) => run.id)).toEqual([latestRun.id]);
    expect(remaining.map((run) => run.id)).not.toContain(olderRun.id);
  });

  it("does not reset a cron interval when pruning old Runs", async () => {
    const automation = await db.automation.create({
      data: {
        name: `Cron ${randomUUID()}`,
        status: AutomationStatus.PUBLISHED,
        publishedSnapshot: {
          nodes: [
            { id: "clock", type: "CRON_TRIGGER", data: { interval: "60 days" } },
            { id: "end", type: "end", data: {} },
          ],
          connections: [{ fromNodeId: "clock", toNodeId: "end" }],
        },
      },
    });

    // The last run is older than the retention window but well inside the
    // 60-day interval, so the trigger must not be due after the prune.
    await createRun(AutomationRunStatus.COMPLETED, daysAgo(40), false, {
      automationId: automation.id,
      startedAt: daysAgo(40),
    });

    await pruneTerminalHistory({
      now: NOW,
      retentionDays: 30,
      batchSize: 100,
    });

    const result = await enqueueDueCronAutomations({
      now: NOW,
      timeZone: "UTC",
    });

    expect(result.fired).toHaveLength(0);
    expect(await db.automationRun.count()).toBe(1);
  });

  it("reads the window from settings", async () => {
    const settings = await getSettings();
    const original = settings.historyRetentionDays;

    try {
      await db.settings.update({
        where: { id: settings.id },
        data: { historyRetentionDays: 7 },
      });

      await expect(getHistoryRetentionDays()).resolves.toBe(7);

      const stale = await createAction({ executedAt: daysAgo(8) });
      const fresh = await createAction({ executedAt: daysAgo(3) });

      const result = await pruneTerminalHistory({ now: NOW, batchSize: 100 });

      expect(result.schedulerActions).toBe(1);
      const remaining = await db.scheduledAction.findMany({
        select: { id: true },
      });
      expect(remaining.map((action) => action.id)).toEqual([fresh.id]);
      expect(stale.id).not.toBe(fresh.id);
    } finally {
      await db.settings.update({
        where: { id: settings.id },
        data: { historyRetentionDays: original ?? DEFAULT_HISTORY_RETENTION_DAYS },
      });
    }
  });
});
