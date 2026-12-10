import "server-only";

import { randomUUID } from "node:crypto";

import { db } from "@/shared/lib/db";
import {
  ContentStatus,
  ScheduledActionStatus,
  ScheduledActionType,
  type Prisma,
  type ScheduledAction,
} from "@/generated/prisma";

import {
  SCHEDULER_BATCH_SIZE,
  SCHEDULER_LEASE_MS,
  SCHEDULER_MAX_ATTEMPTS,
  SCHEDULER_TARGET_TYPES,
  type SchedulerTargetType,
} from "../constants";

/**
 * Statuses of an action that exists on the plan but has not yet been claimed
 * for execution. Callers that reschedule or cancel an action (or guard the
 * single-schedule invariant) use these.
 */
export const PENDING_ACTION_STATUSES: ScheduledActionStatus[] = [
  ScheduledActionStatus.SCHEDULED,
  ScheduledActionStatus.RETRY_WAIT,
];

/**
 * Statuses of an action that is either pending or in-flight. Used for
 * existence checks that must not allow a new schedule while an execution
 * attempt is underway (e.g. the scheduling conflict gate).
 */
export const ACTIVE_ACTION_STATUSES: ScheduledActionStatus[] = [
  ScheduledActionStatus.SCHEDULED,
  ScheduledActionStatus.RETRY_WAIT,
  ScheduledActionStatus.PROCESSING,
];

/**
 * Statuses of an action that has finished. Its result is durable and it is the
 * set retention pruning may delete.
 */
export const TERMINAL_ACTION_STATUSES: ScheduledActionStatus[] = [
  ScheduledActionStatus.SUCCEEDED,
  ScheduledActionStatus.FAILED,
  ScheduledActionStatus.CANCELED,
];

export interface CreateScheduledActionInput {
  type: ScheduledActionType;
  targetType: SchedulerTargetType;
  targetId: string;
  plannedAt: Date;
  timezone: string;
  idempotencyKey: string;
  maxAttempts?: number;
}

export interface FindDueOptions {
  now?: Date;
  batchSize?: number;
}

export interface ClaimOptions {
  leaseId?: string;
  now?: Date;
  leaseMs?: number;
}

export interface UpdateResultInput {
  status: ScheduledActionStatus;
  attempts?: number;
  retryAt?: Date | null;
  executedAt?: Date | null;
  providerId?: string | null;
  lastError?: string | null;
}

export function createIdempotencyKey(
  type: ScheduledActionType,
  targetType: SchedulerTargetType,
  targetId: string,
): string {
  // Include a random suffix so the same target can be scheduled multiple
  // times over its lifetime while still keeping the key stable across
  // retries of one ScheduledAction.
  return `${type}:${targetType}:${targetId}:${randomUUID()}`;
}

export async function createScheduledAction(
  input: CreateScheduledActionInput,
): Promise<ScheduledAction> {
  return createScheduledActionTx(db, input);
}

/**
 * Create a scheduled action inside an existing transaction. Use this when the
 * caller already holds a row lock that serializes scheduling for the target.
 */
export async function createScheduledActionTx(
  tx: Prisma.TransactionClient,
  input: CreateScheduledActionInput,
): Promise<ScheduledAction> {
  return tx.scheduledAction.create({
    data: {
      type: input.type,
      targetType: input.targetType,
      targetId: input.targetId,
      plannedAt: input.plannedAt,
      timezone: input.timezone,
      idempotencyKey: input.idempotencyKey,
      maxAttempts: input.maxAttempts ?? SCHEDULER_MAX_ATTEMPTS,
      status: ScheduledActionStatus.SCHEDULED,
      active: true,
    },
  });
}

export async function getScheduledActionById(
  id: string,
): Promise<ScheduledAction | null> {
  return db.scheduledAction.findUnique({ where: { id } });
}

export async function getActiveScheduledActionByTarget(
  targetType: SchedulerTargetType,
  targetId: string,
): Promise<ScheduledAction | null> {
  return getActiveScheduledActionByTargetTx(db, targetType, targetId);
}

export async function getActiveScheduledActionByTargetTx(
  tx: Prisma.TransactionClient,
  targetType: SchedulerTargetType,
  targetId: string,
): Promise<ScheduledAction | null> {
  return tx.scheduledAction.findFirst({
    where: {
      targetType,
      targetId,
      active: true,
      status: { in: PENDING_ACTION_STATUSES },
    },
  });
}

/**
 * True when the target already has a pending or in-flight action. Used as the
 * scheduling conflict gate: it must also see PROCESSING attempts so a new
 * schedule cannot be created while an execution is already underway.
 */
export async function hasActiveScheduledActionByTargetTx(
  tx: Prisma.TransactionClient,
  targetType: SchedulerTargetType,
  targetId: string,
): Promise<boolean> {
  const action = await tx.scheduledAction.findFirst({
    where: {
      targetType,
      targetId,
      active: true,
      status: { in: ACTIVE_ACTION_STATUSES },
    },
    select: { id: true },
  });

  return action !== null;
}

export async function getActiveScheduledActionByIdempotencyKey(
  idempotencyKey: string,
): Promise<ScheduledAction | null> {
  return db.scheduledAction.findFirst({
    where: {
      idempotencyKey,
      status: { in: PENDING_ACTION_STATUSES },
    },
  });
}

export async function getScheduledActionByIdempotencyKey(
  idempotencyKey: string,
): Promise<ScheduledAction | null> {
  return db.scheduledAction.findFirst({
    where: { idempotencyKey },
  });
}

/**
 * Atomically claim a due scheduled action.
 *
 * An action is eligible when:
 * - status is SCHEDULED and plannedAt <= now
 * - status is RETRY_WAIT and retryAt <= now
 * - status is PROCESSING with an expired lease (worker recovery)
 */
export async function claimDueScheduledAction(
  options: ClaimOptions = {},
): Promise<ScheduledAction | null> {
  const leaseId = options.leaseId ?? randomUUID();
  const now = options.now ?? new Date();
  const leaseExpiresAt = new Date(
    now.getTime() + (options.leaseMs ?? SCHEDULER_LEASE_MS),
  );

  const result = await db.$queryRaw<ScheduledAction[]>`
    UPDATE "ScheduledAction"
    SET "status" = 'PROCESSING',
        "leaseId" = ${leaseId},
        "leaseExpiresAt" = ${leaseExpiresAt},
        "updatedAt" = ${now}
    WHERE id = (
      SELECT id FROM "ScheduledAction"
      WHERE (
          ("status" = 'SCHEDULED' AND "plannedAt" <= ${now})
          OR ("status" = 'RETRY_WAIT' AND "retryAt" <= ${now})
          OR ("status" = 'PROCESSING' AND "leaseExpiresAt" <= ${now})
        )
        AND "status" != 'SUCCEEDED'
        AND "status" != 'FAILED'
        AND "status" != 'CANCELED'
      ORDER BY COALESCE("retryAt", "plannedAt") ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING *
  `;

  return result[0] ?? null;
}

export async function findDueScheduledActions(
  options: FindDueOptions = {},
): Promise<ScheduledAction[]> {
  const now = options.now ?? new Date();
  const batchSize = options.batchSize ?? SCHEDULER_BATCH_SIZE;

  return db.$queryRaw<ScheduledAction[]>`
    SELECT * FROM "ScheduledAction"
    WHERE (
        ("status" = 'SCHEDULED' AND "plannedAt" <= ${now})
        OR ("status" = 'RETRY_WAIT' AND "retryAt" <= ${now})
        OR ("status" = 'PROCESSING' AND "leaseExpiresAt" <= ${now})
      )
      AND "status" != 'SUCCEEDED'
      AND "status" != 'FAILED'
      AND "status" != 'CANCELED'
    ORDER BY COALESCE("retryAt", "plannedAt") ASC
    LIMIT ${batchSize}
  `;
}

export async function updateScheduledActionResult(
  id: string,
  input: UpdateResultInput,
): Promise<ScheduledAction> {
  const isTerminal =
    input.status === ScheduledActionStatus.SUCCEEDED ||
    input.status === ScheduledActionStatus.FAILED ||
    input.status === ScheduledActionStatus.CANCELED;

  return db.scheduledAction.update({
    where: { id },
    data: {
      status: input.status,
      active: !isTerminal,
      ...(input.attempts !== undefined && { attempts: input.attempts }),
      ...(input.retryAt !== undefined && { retryAt: input.retryAt }),
      ...(input.executedAt !== undefined && { executedAt: input.executedAt }),
      ...(input.providerId !== undefined && { providerId: input.providerId }),
      ...(input.lastError !== undefined && { lastError: input.lastError }),
      leaseId: null,
      leaseExpiresAt: null,
    },
  });
}

export async function cancelScheduledAction(
  id: string,
  now = new Date(),
): Promise<ScheduledAction> {
  return cancelScheduledActionTx(db, id, now);
}

export async function cancelScheduledActionTx(
  tx: Prisma.TransactionClient,
  id: string,
  now = new Date(),
): Promise<ScheduledAction> {
  return tx.scheduledAction.update({
    where: { id },
    data: {
      status: ScheduledActionStatus.CANCELED,
      active: false,
      canceledAt: now,
      leaseId: null,
      leaseExpiresAt: null,
      retryAt: null,
    },
  });
}

export async function rescheduleScheduledAction(
  id: string,
  plannedAt: Date,
  timezone: string,
  now = new Date(),
): Promise<ScheduledAction> {
  return rescheduleScheduledActionTx(
    db,
    id,
    plannedAt,
    timezone,
    now,
  );
}

export async function rescheduleScheduledActionTx(
  tx: Prisma.TransactionClient,
  id: string,
  plannedAt: Date,
  timezone: string,
  now = new Date(),
): Promise<ScheduledAction> {
  return tx.scheduledAction.update({
    where: { id },
    data: {
      plannedAt,
      timezone,
      status: ScheduledActionStatus.SCHEDULED,
      active: true,
      retryAt: null,
      attempts: 0,
      leaseId: null,
      leaseExpiresAt: null,
      lastError: null,
      updatedAt: now,
    },
  });
}

/**
 * Mark the active scheduled action for a target as SUCCEEDED inside an
 * existing transaction. Used by the publication workflow so the action is
 * invalidated atomically with the Post state change, leaving no window in
 * which the worker could process the same root afterwards.
 */
export async function markActiveScheduledActionSucceededTx(
  tx: Prisma.TransactionClient,
  targetType: SchedulerTargetType,
  targetId: string,
  executedAt: Date,
): Promise<ScheduledAction | null> {
  const action = await tx.scheduledAction.findFirst({
    where: {
      targetType,
      targetId,
      active: true,
      status: { in: ACTIVE_ACTION_STATUSES },
    },
  });

  if (!action) {
    return null;
  }

  return tx.scheduledAction.update({
    where: { id: action.id },
    data: {
      status: ScheduledActionStatus.SUCCEEDED,
      active: false,
      attempts: action.attempts + 1,
      executedAt,
      retryAt: null,
      lastError: null,
      leaseId: null,
      leaseExpiresAt: null,
    },
  });
}

export async function countActiveScheduledActionsByTarget(
  targetType: SchedulerTargetType,
  targetId: string,
): Promise<number> {
  return db.scheduledAction.count({
    where: {
      targetType,
      targetId,
      active: true,
      status: { in: ACTIVE_ACTION_STATUSES },
    },
  });
}

/**
 * Backfill scheduled post versions into ScheduledAction records.
 *
 * Used at cutover from the legacy scheduler: a root whose current version is
 * `SCHEDULED` must be backed by an active `PUBLISH_POST` action, otherwise the
 * worker would never publish it. Idempotent: roots that already have any
 * `PUBLISH_POST` action (any state) are excluded from the query, so repeated
 * runs cannot create duplicates and a loop over this function progresses
 * through the whole backlog instead of re-processing the same first page.
 */
export async function backfillScheduledPosts(
  _now = new Date(),
  batchSize = SCHEDULER_BATCH_SIZE,
): Promise<{ created: number; skipped: number }> {
  const backfilledRootIds = await db.scheduledAction.findMany({
    where: {
      type: ScheduledActionType.PUBLISH_POST,
      targetType: SCHEDULER_TARGET_TYPES.POST_ROOT,
    },
    select: { targetId: true },
    distinct: ["targetId"],
  });

  const scheduledRoots = await db.postRoot.findMany({
    where: {
      id: { notIn: backfilledRootIds.map((action) => action.targetId) },
      currentVersion: {
        status: ContentStatus.SCHEDULED,
        scheduledAt: { not: null },
      },
    },
    select: {
      id: true,
      currentVersion: { select: { scheduledAt: true } },
    },
    orderBy: { id: "asc" },
    take: batchSize,
  });

  let created = 0;
  let skipped = 0;

  for (const root of scheduledRoots) {
    const scheduledAt = root.currentVersion?.scheduledAt;
    if (!scheduledAt) {
      skipped++;
      continue;
    }

    const targetType = SCHEDULER_TARGET_TYPES.POST_ROOT;
    await createScheduledAction({
      type: ScheduledActionType.PUBLISH_POST,
      targetType,
      targetId: root.id,
      plannedAt: scheduledAt,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      idempotencyKey: createIdempotencyKey(
        ScheduledActionType.PUBLISH_POST,
        targetType,
        root.id,
      ),
      maxAttempts: SCHEDULER_MAX_ATTEMPTS,
    });

    created++;
  }

  return { created, skipped };
}
