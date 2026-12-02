import { describe, expect, it } from "vitest";

import { storedFilePath } from "../file-path";
import { storageKeyFromMediaUrl } from "../url";

describe("storedFilePath for a Media", () => {
  it("composes the canonical relative address for a storage key", () => {
    expect(storedFilePath("MEDIA", "default/abc/1/original")).toBe(
      "/media/default/abc/1/original",
    );
  });

  it("does not double the slash when the key starts with one", () => {
    expect(storedFilePath("MEDIA", "/default/abc/1/original")).toBe(
      "/media/default/abc/1/original",
    );
  });
});

describe("storageKeyFromMediaUrl", () => {
  it("extracts the key from a canonical /media/<key> URL", () => {
    expect(storageKeyFromMediaUrl("/media/default/abc/1/original")).toBe(
      "default/abc/1/original",
    );
  });

  it("ignores the delivery token and an absolute canonical form", () => {
    expect(
      storageKeyFromMediaUrl(
        "/media/default/abc/1/original?mt=anything",
      ),
    ).toBe("default/abc/1/original");
    expect(
      storageKeyFromMediaUrl(
        "https://example.test/media/default/abc/1/original",
      ),
    ).toBe("default/abc/1/original");
  });

  it("does not read the removed legacy or provider address shapes", () => {
    expect(storageKeyFromMediaUrl("/assets/legacy-key")).toBeNull();
    expect(
      storageKeyFromMediaUrl("https://ghhc7ejbae.ufs.sh/f/provider-key"),
    ).toBeNull();
    expect(
      storageKeyFromMediaUrl("https://utfs.io/a/ghhc7ejbae/provider-key"),
    ).toBeNull();
  });

  it("returns null for unrelated URLs", () => {
    expect(storageKeyFromMediaUrl("https://example.com/cover.jpg")).toBeNull();
  });
});
