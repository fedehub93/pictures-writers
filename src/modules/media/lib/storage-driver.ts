/**
 * The storage drivers an Installation can choose between.
 *
 * Client-safe and dependency-free: the media library renders the choice from
 * the same values the settings API validates, so there is no second source of
 * truth for what "a driver" means.
 */

export const STORAGE_DRIVERS = ["local"] as const;

export type StorageDriverName = (typeof STORAGE_DRIVERS)[number];

/** Human labels for the admin-facing choice. */
export const STORAGE_DRIVER_LABELS: Record<StorageDriverName, string> = {
  local: "Local disk",
};

/**
 * The media library's view of the choice: the driver the next upload will use.
 */
export interface StorageDriverChoice {
  active: StorageDriverName;
}

/**
 * Parses a driver submitted by the backoffice or read from Installation
 * settings. Only the exact names are accepted: an unknown value is rejected
 * rather than falling through to a default, so a typo never silently changes
 * where an upload lands.
 */
export function parseStorageDriver(value: unknown): StorageDriverName | null {
  return typeof value === "string" &&
    (STORAGE_DRIVERS as readonly string[]).includes(value)
    ? (value as StorageDriverName)
    : null;
}

/**
 * The driver an Installation writes with, read from the setting it stored. A
 * name this build no longer offers — including a provider removed from the
 * product — is treated as absent, so an upgrade never strands uploads on a
 * driver that is gone.
 */
export function storageDriverNameFromSetting(value: unknown): StorageDriverName {
  return parseStorageDriver(value) ?? STORAGE_DRIVERS[0];
}
