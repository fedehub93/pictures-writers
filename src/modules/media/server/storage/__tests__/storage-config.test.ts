import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  createStorageDriver,
  driverForStorageDriver,
  storageConfigFromEnv,
  storageDriverNameFromSetting,
} from "../driver";

describe("storageConfigFromEnv", () => {
  it("falls back to local disk when nothing is configured", () => {
    expect(storageConfigFromEnv({})).toEqual({
      driver: "local",
      root: path.resolve(".media-storage"),
    });
  });

  it("ignores a leftover provider selection and token", () => {
    expect(
      storageConfigFromEnv({
        MEDIA_STORAGE_DRIVER: "uploadthing",
        UPLOADTHING_TOKEN: "secret",
      }),
    ).toEqual({
      driver: "local",
      root: path.resolve(".media-storage"),
    });
  });

  it("selects the local driver from configuration", () => {
    expect(
      storageConfigFromEnv({
        MEDIA_STORAGE_DRIVER: "local",
        MEDIA_STORAGE_LOCAL_ROOT: "/var/media",
        UPLOADTHING_TOKEN: "secret",
      }),
    ).toEqual({
      driver: "local",
      root: "/var/media",
    });
  });

  it("ignores a leftover local public prefix", () => {
    expect(
      storageConfigFromEnv({
        MEDIA_STORAGE_DRIVER: "local",
        MEDIA_STORAGE_LOCAL_ROOT: "/var/media",
        MEDIA_STORAGE_LOCAL_PUBLIC_URL: "/files",
      }),
    ).toEqual({
      driver: "local",
      root: "/var/media",
    });
  });
});

describe("storageDriverNameFromSetting", () => {
  it("accepts the one driver the product offers", () => {
    expect(storageDriverNameFromSetting("local", {})).toBe("local");
  });

  it("treats a stored value the application no longer knows as absent", () => {
    expect(
      storageDriverNameFromSetting("uploadthing", {
        MEDIA_STORAGE_DRIVER: "uploadthing",
      }),
    ).toBe("local");
    expect(storageDriverNameFromSetting("s3", {})).toBe("local");
    expect(storageDriverNameFromSetting(undefined, {})).toBe("local");
  });
});

describe("createStorageDriver", () => {
  it("writes through the local driver", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "media-storage-config-"));

    try {
      const driver = createStorageDriver({
        driver: "local",
        root,
      });

      await driver.put("media-1/1/original", new Uint8Array([7]), "image/png");

      await expect(driver.get("media-1/1/original")).resolves.toEqual(
        new Uint8Array([7]),
      );
      await expect(driver.url("media-1/1/original")).resolves.toBe(
        "/media/media-1/1/original",
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("composes the canonical address when a leftover public prefix is set", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "media-storage-config-"));

    try {
      const driver = driverForStorageDriver("local", {
        MEDIA_STORAGE_LOCAL_ROOT: root,
        MEDIA_STORAGE_LOCAL_PUBLIC_URL: "/files",
      });

      await driver.put("media-1/1/original", new Uint8Array([7]), "image/png");

      await expect(driver.url("media-1/1/original")).resolves.toBe(
        "/media/media-1/1/original",
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("refuses a driver name the product no longer implements", () => {
    expect(() => driverForStorageDriver("uploadthing", {})).toThrowError(
      /Unknown storage driver/,
    );
  });
});
