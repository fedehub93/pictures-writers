import "server-only";

import type { Data } from "@puckeditor/core";

import type { SavedComponents } from "@/puck/config";

/**
 * The neutral document Bootstrap publishes as a new Installation's Home.
 *
 * It is intentionally a heading and a text block, with no latest posts,
 * reviews, form or image: a fresh database has none of those, and inheriting
 * another customer's brand is exactly what this Home exists to prevent.
 */
export const STARTER_HOME_PUCK_DATA: Data<SavedComponents> = {
  root: {},
  content: [
    {
      type: "Heading",
      props: {
        id: "home-heading",
        text: "<p>Home</p>",
        level: "h1",
      },
    },
    {
      type: "Text",
      props: {
        id: "home-text",
        text: "<p>This is your home page. Edit it in the page builder.</p>",
      },
    },
  ],
};
