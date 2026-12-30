import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { renderPostBodyBlock } from "../blocks/PostBody/render";
import { getTemplateEditorConfig } from "../template/editor-config";

describe("Content block (PostBody)", () => {
  it("is labelled Content in the editor config", () => {
    const postBody =
      getTemplateEditorConfig("POST_DETAIL").components.PostBody;

    expect(postBody.label).toBe("Content");
  });

  it("shows a Content marker in the canvas when the entity has no body", () => {
    const html = renderToStaticMarkup(
      <>{renderPostBodyBlock({ body: null, editing: true })}</>,
    );

    expect(html).toContain("Content");
    expect(html).not.toContain("Post body");
  });

  it("renders nothing publicly when the entity has no body", () => {
    expect(
      renderToStaticMarkup(
        <>{renderPostBodyBlock({ body: null, editing: false })}</>,
      ),
    ).toBe("");
  });
});
