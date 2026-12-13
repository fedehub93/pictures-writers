import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

import { revalidatePath } from "next/cache";

import { revalidateContent } from "../revalidate-content";

describe("revalidateContent", () => {
  beforeEach(() => {
    vi.mocked(revalidatePath).mockClear();
  });

  it("revalidates the home and every public Page route when a post changes", () => {
    revalidateContent("post", "blog/example");

    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
    // LatestPosts is available on every Page, so a non-home Page carrying it
    // must be invalidated too.
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/blog/example");
  });

  it("keeps the Home revalidation layout-scoped", () => {
    revalidateContent("home");

    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("revalidates every public Page route when a review changes", () => {
    revalidateContent("review");

    // Reviews render on the home and on product pages...
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(revalidatePath).toHaveBeenCalledWith("/shop", "layout");
    // ...and the block is available on every Page, so a non-home Page carrying
    // it must be invalidated too.
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
  });
});
