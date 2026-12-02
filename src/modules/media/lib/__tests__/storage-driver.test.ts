import { describe, expect, it } from "vitest";

import { parseStorageDriver, STORAGE_DRIVERS } from "../storage-driver";

describe("parseStorageDriver", () => {
  it("accepts the one driver the application can write with", () => {
    expect(STORAGE_DRIVERS).toEqual(["local"]);
    expect(parseStorageDriver("local")).toBe("local");
  });

  it("rejects a driver the product no longer offers", () => {
    expect(parseStorageDriver("uploadthing")).toBeNull();
  });

  it("rejects an unknown driver instead of falling through to a default", () => {
    for (const value of [
      undefined,
      null,
      "",
      " ",
      "s3",
      "Local",
      "local ",
      0,
      1,
      true,
      {},
      ["local"],
    ]) {
      expect(parseStorageDriver(value)).toBeNull();
    }
  });
});
