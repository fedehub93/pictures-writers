import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AutomationRunStatus,
  AutomationStatus,
  ContentStatus,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import { cleanupAutomationTables } from "@/modules/automations/lib/cleanup";
import { enqueueRun } from "@/modules/automations/lib/automation-ingestion";
import { schedulePost } from "@/modules/blog/posts/lib/schedule-post";
import {
  seedPost,
  type SeedPostOptions,
} from "@/modules/blog/posts/lib/__tests__/root-fixtures";

import {
  isPumpEnabled,
  resolvePumpIntervalMs,
  runPumpTick,
  startSchedulerPump,
  stopSchedulerPump,
} from "../pump";

describe("scheduler pump timer", () => {
  afterEach(() => {
    stopSchedulerPump();
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.SCHEDULER_PUMP;
    delete process.env.SCHEDULER_PUMP_INTERVAL_MS;
  });

  it("runs once immediately and then on the interval", async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValue(undefined);

    const timer = startSchedulerPump({ run, intervalMs: 1000 });

    expect(timer).not.toBeNull();
    expect(run).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(3000);

    expect(run).toHaveBeenCalledTimes(4);
  });

  it("does not start twice and can be stopped", () => {
    const run = vi.fn().mockResolvedValue(undefined);

    expect(startSchedulerPump({ run, intervalMs: 1000 })).not.toBeNull();
    expect(startSchedulerPump({ run, intervalMs: 1000 })).toBeNull();

    stopSchedulerPump();
    expect(startSchedulerPump({ run, intervalMs: 1000 })).not.toBeNull();
  });

  it("logs a failed tick and keeps ticking", async () => {
    vi.useFakeTimers();
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const run = vi.fn().mockRejectedValue(new Error("database down"));

    startSchedulerPump({ run, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "[scheduler:pump]",
      expect.any(Error),
    );
    expect(run.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("is on by default and off with one environment variable", () => {
    delete process.env.SCHEDULER_PUMP;
    expect(isPumpEnabled()).toBe(true);

    for (const value of ["off", "OFF", "false", "0", "no"]) {
      process.env.SCHEDULER_PUMP = value;
      expect(isPumpEnabled()).toBe(false);
    }

    process.env.SCHEDULER_PUMP = "on";
    expect(isPumpEnabled()).toBe(true);
  });

  it("reads the interval from the environment with a default", () => {
    delete process.env.SCHEDULER_PUMP_INTERVAL_MS;
    expect(resolvePumpIntervalMs()).toBe(300_000);

    process.env.SCHEDULER_PUMP_INTERVAL_MS = "5000";
    expect(resolvePumpIntervalMs()).toBe(5000);

    process.env.SCHEDULER_PUMP_INTERVAL_MS = "not-a-number";
    expect(resolvePumpIntervalMs()).toBe(300_000);
  });
});

const waitGraph = {
  nodes: [
    { id: "trigger", type: "manual", data: {} },
    { id: "wait", type: "wait", data: { delayMs: 60_000 } },
    { id: "end", type: "end", data: {} },
  ],
  connections: [
    { fromNodeId: "trigger", toNodeId: "wait" },
    { fromNodeId: "wait", toNodeId: "end" },
  ],
};

describe("runPumpTick", () => {
  const createdRootIds: string[] = [];

  const createPost = async (options: SeedPostOptions = {}) => {
    const created = await seedPost({
      ...options,
      slug: options.slug ?? `pump-post-${randomUUID()}`,
    });

    createdRootIds.push(created.rootId);
    return created;
  };

  beforeEach(async () => {
    await db.scheduledAction.deleteMany({});
    await cleanupAutomationTables();
  });

  afterEach(async () => {
    await db.scheduledAction.deleteMany({});
    await cleanupAutomationTables();

    if (createdRootIds.length > 0) {
      await db.postRoot.deleteMany({ where: { id: { in: createdRootIds } } });
      createdRootIds.length = 0;
    }
  });

  it("publishes a due scheduled post with no external trigger", async () => {
    const now = new Date("2025-06-01T10:00:00.000Z");
    const runAt = new Date("2025-06-01T12:00:00.000Z");

    const post = await createPost({ status: ContentStatus.DRAFT });
    await schedulePost({
      versionId: post.version.id,
      rootId: post.rootId,
      scheduledAt: new Date("2025-06-01T11:00:00.000Z"),
      now,
    });

    await runPumpTick({
      now: runAt,
      timeZone: "UTC",
      retentionDays: 3650,
    });

    const version = await db.postVersion.findUnique({
      where: { id: post.version.id },
    });

    expect(version?.status).toBe(ContentStatus.PUBLISHED);
  });

  it("resumes and completes an automation with a wait across ticks", async () => {
    const start = new Date("2025-06-01T10:00:00.000Z");
    const automation = await db.automation.create({
      data: {
        name: "Wait chain",
        status: AutomationStatus.PUBLISHED,
        publishedSnapshot: waitGraph,
      },
    });
    const run = await enqueueRun(
      { automationId: automation.id, triggerType: "manual" },
      start,
    );

    await runPumpTick({
      now: start,
      timeZone: "UTC",
      retentionDays: 3650,
    });

    const parked = await db.automationRun.findUnique({
      where: { id: run!.id },
    });
    const waitStep = await db.automationRunStep.findFirst({
      where: { runId: run!.id, nodeId: "wait" },
    });

    expect(parked?.status).toBe(AutomationRunStatus.RUNNING);
    expect(waitStep?.resumeAt?.getTime()).toBeGreaterThan(start.getTime());

    await runPumpTick({
      now: new Date(waitStep!.resumeAt!.getTime() + 1000),
      timeZone: "UTC",
      retentionDays: 3650,
    });

    const completed = await db.automationRun.findUnique({
      where: { id: run!.id },
    });

    expect(completed?.status).toBe(AutomationRunStatus.COMPLETED);
  });
});
