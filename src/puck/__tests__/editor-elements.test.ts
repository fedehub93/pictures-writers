import { SquareIcon } from "lucide-react";
import { describe, expect, it } from "vitest";

import { editorComponentConfigs } from "../config";
import {
  ELEMENT_ICONS,
  ELEMENT_LABELS,
} from "../editor/ui/view/element-meta";

describe("editor element metadata", () => {
  it("gives the header-only blocks dedicated icons", () => {
    for (const name of ["TopBar", "SearchBar", "NavbarBlock"]) {
      expect(ELEMENT_ICONS[name], `${name} icon`).toBeDefined();
      expect(ELEMENT_ICONS[name], `${name} icon`).not.toBe(SquareIcon);
    }
  });

  it("gives the header-only blocks human labels", () => {
    expect(ELEMENT_LABELS.TopBar).toBe("Top bar");
    expect(ELEMENT_LABELS.SearchBar).toBe("Search bar");
    expect(ELEMENT_LABELS.NavbarBlock).toBe("Navbar");
  });

  it("gives the dynamic blocks dedicated icons and human labels", () => {
    for (const name of [
      "PostBody",
      "LatestPosts",
      "Products",
      "Reviews",
      "ProductGallery",
    ]) {
      expect(ELEMENT_ICONS[name], `${name} icon`).toBeDefined();
      expect(ELEMENT_ICONS[name], `${name} icon`).not.toBe(SquareIcon);
    }

    expect(editorComponentConfigs.PostBody?.label).toBe("Content");
    expect(editorComponentConfigs.LatestPosts?.label).toBe("Latest posts");
    expect(editorComponentConfigs.Products?.label).toBe("Products");
    expect(editorComponentConfigs.Reviews?.label).toBe("Reviews");
    expect(editorComponentConfigs.ProductGallery?.label).toBe(
      "Product gallery",
    );
  });
});
