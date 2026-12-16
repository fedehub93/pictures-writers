// @vitest-environment happy-dom
import type { Metadata, PuckContext } from "@puckeditor/core";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { formatDate } from "@/lib/format";
import type { PublishedReview } from "@/modules/reviews/lib/published-reviews";

import { config as pageEditorConfig } from "../config";
import { REVIEWS_COLLECTION } from "../blocks/Reviews/defaults";
import { renderReviewsBlock } from "../blocks/Reviews/render";
import type { ReviewsContent } from "../blocks/Reviews/types";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

function review({
  name,
  comment,
  date,
  verifiedPurchase = false,
}: {
  name: string;
  comment: string;
  date: string;
  verifiedPurchase?: boolean;
}): PublishedReview {
  return {
    id: `review-${name}`,
    reviewerName: name,
    role: "Sceneggiatrice",
    rating: 4.5,
    comment,
    date: new Date(date),
    verifiedPurchase,
  };
}

/**
 * Newest first, the order the public query returns. The block only slices; the
 * ordering stays in the query, so the canvas and the page cannot disagree.
 */
const REVIEWS: PublishedReview[] = [
  review({
    name: "Ada Writer",
    comment: "A long review that would stretch the card if it were not truncated.",
    date: "2099-03-01T00:00:00Z",
    verifiedPurchase: true,
  }),
  review({
    name: "Grace Editor",
    comment: "An older but equally long review for the second card.",
    date: "2099-01-01T00:00:00Z",
  }),
];

function publicMarkup(
  content: ReviewsContent,
  items: PublishedReview[] = REVIEWS,
  layout?: Record<string, unknown>,
) {
  return renderToStaticMarkup(
    <>
      {renderReviewsBlock({
        content,
        styles: layout ? { base: { layout } } : undefined,
        items,
        editing: false,
      })}
    </>,
  );
}

function editorMarkup(content: ReviewsContent, metadata: Metadata = {}) {
  const render = pageEditorConfig.components.Reviews.render as (props: {
    id: string;
    content: ReviewsContent;
    puck: PuckContext;
  }) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      id: "reviews",
      content,
      puck: { ...PUCK, metadata },
    }),
  );
}

function metadata(items: PublishedReview[] = []): Metadata {
  return { collections: { [REVIEWS_COLLECTION]: { items } } };
}

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
});

describe("Reviews block", () => {
  it("renders the requested limit with the newest review first", () => {
    const one = publicMarkup({ limit: 1 });
    const two = publicMarkup({ limit: 2 });

    expect(one).toContain("Ada Writer");
    expect(one).not.toContain("Grace Editor");
    expect(two).toContain("Ada Writer");
    expect(two).toContain("Grace Editor");
    expect(two.indexOf("Ada Writer")).toBeLessThan(two.indexOf("Grace Editor"));
  });

  it("uses the authored number of columns and falls back to two", () => {
    expect(publicMarkup({ limit: 4 })).toContain(
      "--gtc-d:repeat(2, minmax(0, 1fr))",
    );
    expect(publicMarkup({ limit: 4, columns: 3 })).toContain(
      "--gtc-d:repeat(3, minmax(0, 1fr))",
    );
  });

  it("hides stars, date and verified purchase independently", () => {
    const full = publicMarkup({ limit: 4 });
    const withoutStars = publicMarkup({ limit: 4, showStars: false });
    const withoutDate = publicMarkup({ limit: 4, showDate: false });
    const withoutVerified = publicMarkup({
      limit: 4,
      showVerifiedPurchase: false,
    });

    const date = formatDate({ date: new Date("2099-03-01T00:00:00Z") });

    expect(full).toContain("lucide-star");
    expect(full).toContain(date);
    expect(full).toContain("Acquisto verificato");

    expect(withoutStars).not.toContain("lucide-star");
    expect(withoutDate).not.toContain(date);
    expect(withoutVerified).not.toContain("Acquisto verificato");
  });

  it("truncates every card and offers a read-more control", () => {
    const markup = publicMarkup({ limit: 4 });

    expect(markup).toContain("line-clamp-3");
    expect(markup).toContain("Leggi tutto");
  });

  it("renders nothing publicly when the collection is empty", () => {
    expect(publicMarkup({ limit: 4 }, [])).toBe("");
  });

  it("keeps an empty collection selectable in the canvas", () => {
    expect(editorMarkup({ limit: 4 }, metadata())).toContain(
      "No published reviews yet.",
    );
  });

  it("previews the server snapshot from Puck metadata", () => {
    const canvas = editorMarkup({ limit: 1 }, metadata(REVIEWS));

    expect(canvas).toContain("Ada Writer");
    expect(canvas).not.toContain("Grace Editor");
  });

  it("applies the same markup in the canvas and on the page", () => {
    const canvas = editorMarkup({ limit: 2 }, metadata(REVIEWS));
    const page = publicMarkup({ limit: 2 });

    expect(page).toBe(canvas);
  });

  it("applies the CSS ID to the block root", () => {
    const markup = publicMarkup({ limit: 4 }, REVIEWS, {
      cssId: "#What-Students-Say",
    });

    expect(markup).toContain('id="what-students-say"');
    expect(markup).toContain("puck-block-root");
  });

  it("opens the full review in a dialog from Leggi tutto", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root!.render(
        <>
          {renderReviewsBlock({
            content: { limit: 1 },
            items: REVIEWS,
            editing: false,
          })}
        </>,
      );
    });

    const readMore = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Leggi tutto"),
    );

    await act(async () => {
      readMore!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');

    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain("Recensione");
    expect(dialog!.textContent).toContain(REVIEWS[0]!.comment);
    expect(dialog!.textContent).toContain("Chiudi");

    const close = Array.from(dialog!.querySelectorAll("button")).find(
      (button) => button.textContent?.includes("Chiudi"),
    );

    await act(async () => {
      close!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
