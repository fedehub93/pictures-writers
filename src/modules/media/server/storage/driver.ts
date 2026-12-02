import "server-only";

import path from "node:path";

import {
  parseStorageDriver,
  type StorageDriverName,
} from "@/modules/media/lib/storage-driver";

import { createLocalStorageDriver } from "./local";
import type { StorageDriver } from "./types";

export type { StorageDriverName };

export type StorageDriverConfig = { driver: "local"; root: string };

export type StorageEnvironment = Record<string, string | undefined>;

export const DEFAULT_LOCAL_ROOT = ".media-storage";
export const DEFAULT_INSTALLATION_SLUG = "default";

/**
 * The one driver the product writes with. A fresh Installation needs no
 * provider account, and an environment selection from an older installation is
 * ignored rather than honoured.
 */
export function storageConfigFromEnv(
  env: StorageEnvironment = process.env,
): StorageDriverConfig {
  return {
    driver: "local",
    root: getLocalStorageRoot(env),
  };
}

export interface ResolvedStorageDriver {
  driver: StorageDriver;
  name: StorageDriverName;
}

export function getInstallationSlug(
  env: StorageEnvironment = process.env,
): string {
  const slug = env.INSTALLATION_SLUG?.trim();
  return slug || DEFAULT_INSTALLATION_SLUG;
}

export function getLocalStorageRoot(
  env: StorageEnvironment = process.env,
): string {
  return env.MEDIA_STORAGE_LOCAL_ROOT || path.resolve(DEFAULT_LOCAL_ROOT);
}

/**
 * Whether this instance can reach the driver. Local disk is always available;
 * a recorded name this build no longer offers is not.
 */
export function isStorageDriverConfigured(name: StorageDriverName): boolean {
  return name === "local";
}

/**
 * The driver a new upload will use: the saved Installation setting when this
 * build still knows it, then local disk. With one implementation, a value the
 * application no longer offers is treated as absent so an upgrade never breaks
 * uploads; the settings API rejects such a value before it can be written.
 */
export function storageDriverNameFromSetting(
  setting: unknown,
  env: StorageEnvironment = process.env,
): StorageDriverName {
  return parseStorageDriver(setting) ?? storageConfigFromEnv(env).driver;
}

export function createStorageDriver(
  config: StorageDriverConfig = storageConfigFromEnv(),
): StorageDriver {
  return createLocalStorageDriver(config);
}

export function resolveStorageDriver(
  env: StorageEnvironment = process.env,
): ResolvedStorageDriver {
  const config = storageConfigFromEnv(env);
  return { driver: createStorageDriver(config), name: config.driver };
}

export function getStorageDriver(env?: StorageEnvironment): StorageDriver {
  return resolveStorageDriver(env).driver;
}

export type RecordedStorageDriverResolution =
  | { resolved: true; driver: StorageDriver; name: StorageDriverName }
  | {
      resolved: false;
      /** Why the row's objects cannot be reached from this instance. */
      reason: string;
    };

export type RecordedStorageDriverNameResolution =
  | { resolved: true; name: StorageDriverName }
  | {
      resolved: false;
      /** The known driver that is not configured, or `null` for an unknown name. */
      name: StorageDriverName | null;
      /** Why the row's objects cannot be reached from this instance. */
      reason: string;
    };

/**
 * The driver name an existing row records. A row from before the storage seam,
 * or one that names a driver this build no longer offers, is reported as
 * `unknown` rather than resolved to a provider that is no longer part of the
 * product.
 */
export function recordedStorageDriverName(recorded: string | null): string {
  return recorded?.trim() || "unknown";
}

/**
 * The driver name that owns one Media row, resolved from the driver recorded on
 * that row rather than from the active choice.
 *
 * Pure, so a read-only caller (the audit) can answer the same question as the
 * batch operations without building a client or touching a provider. A name
 * this build does not know — including the removed provider and a record with
 * no driver at all — is unresolvable rather than a reason to guess.
 */
export function resolveMediaDriverName(
  recorded: string | null,
): RecordedStorageDriverNameResolution {
  const name = parseStorageDriver(recorded);

  if (name === null) {
    return {
      resolved: false,
      name: null,
      reason:
        recorded === null || recorded.trim() === ""
          ? "no storage driver recorded"
          : `unknown storage driver "${recorded}"`,
    };
  }

  if (!isStorageDriverConfigured(name)) {
    return {
      resolved: false,
      name,
      reason: `storage driver "${name}" is not configured`,
    };
  }

  return { resolved: true, name };
}

/**
 * The driver client that owns one Media row's objects, built from the name
 * `resolveMediaDriverName` resolved rather than from the active choice.
 *
 * The rules for a missing or unknown driver live in `resolveMediaDriverName`;
 * this adds the client, reusing the active one (or a cached one) when the row's
 * driver matches.
 *
 * Pass `cache` to a batch so every row written by the same driver shares one
 * client instead of building one per Media.
 */
export function resolveMediaStorageDriver(
  recorded: string | null,
  {
    active,
    env = process.env,
    cache,
  }: {
    active: ResolvedStorageDriver;
    env?: StorageEnvironment;
    cache?: Map<StorageDriverName, StorageDriver>;
  },
): RecordedStorageDriverResolution {
  const resolution = resolveMediaDriverName(recorded);

  if (!resolution.resolved) {
    return { resolved: false, reason: resolution.reason };
  }

  const { name } = resolution;

  if (name === active.name) {
    return { resolved: true, driver: active.driver, name };
  }

  const cached = cache?.get(name);
  if (cached) return { resolved: true, driver: cached, name };

  const driver = driverForStorageDriver(name, env);
  cache?.set(name, driver);

  return { resolved: true, driver, name };
}

export function driverForStorageDriver(
  name: string | null | undefined,
  env: StorageEnvironment = process.env,
): StorageDriver {
  const driverName = parseStorageDriver(name);

  if (driverName !== "local") {
    throw new Error(`Unknown storage driver "${name ?? ""}".`);
  }

  return createLocalStorageDriver({
    root: getLocalStorageRoot(env),
  });
}
