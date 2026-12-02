import { afterEach, describe, expect, it } from "vitest";

import {
  resetStorageDriverSetting,
  setStorageDriverSetting,
} from "@/modules/media/server/__tests__/storage-setting-fixtures";

import {
  getStorageDriverChoice,
  resolveActiveStorageDriver,
} from "../active";

afterEach(async () => {
  await resetStorageDriverSetting();
});

describe("resolveActiveStorageDriver", () => {
  it("resolves the one implementation the product offers", async () => {
    await setStorageDriverSetting("local");

    const resolved = await resolveActiveStorageDriver({
      MEDIA_STORAGE_LOCAL_ROOT: "/tmp/media",
    });

    expect(resolved.name).toBe("local");
  });

  it("treats a removed driver setting as absent rather than failing uploads", async () => {
    await setStorageDriverSetting("uploadthing");

    const resolved = await resolveActiveStorageDriver({});

    expect(resolved.name).toBe("local");
  });

  it("picks up a saved choice on the next resolution, without a restart", async () => {
    await setStorageDriverSetting(null);

    await expect(resolveActiveStorageDriver({})).resolves.toMatchObject({
      name: "local",
    });

    await setStorageDriverSetting("local");

    await expect(
      resolveActiveStorageDriver({ MEDIA_STORAGE_LOCAL_ROOT: "/tmp/media" }),
    ).resolves.toMatchObject({ name: "local" });
  });
});

describe("getStorageDriverChoice", () => {
  it("reports the active driver", async () => {
    await setStorageDriverSetting(null);

    await expect(getStorageDriverChoice({})).resolves.toEqual({
      active: "local",
    });
  });
});
