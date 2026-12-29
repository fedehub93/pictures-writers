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

  it("revalidates the page-type route pattern when a template changes", () => {
    // A template has no URL of its own: what changes is every dynamic page
    // of its page type, so the scope revalidates the registry's route
    // pattern as a page file.
    revalidateContent("template", "/(home)/(routes)/[...slug]");

    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledTimes(1);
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

  it("revalidates category archive route patterns and listing surfaces on a category edit", () => {
    revalidateContent("category", "blog/craft");

    expect(revalidatePath).toHaveBeenCalledWith("/blog/craft");
    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/shop", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/shop/[categorySlug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/shop/[categorySlug]/[productSlug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
  });

  it("revalidates the blog archive route and listing surfaces on a tag edit", () => {
    revalidateContent("tag", "blog/noir");

    expect(revalidatePath).toHaveBeenCalledWith("/blog/noir");
    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
    expect(revalidatePath).not.toHaveBeenCalledWith("/shop", "layout");
  });

  it("revalidates post surfaces on an author edit", () => {
    revalidateContent("author");

    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
  });
});
