import { describe, expect, it } from "vitest";

import { migrateStyleBase } from "../migrate-style-base";

/**
 * A page document as the editor stores it: the root holds props but no `type`,
 * blocks live in `content`, nested blocks in a slot under `props` and zone
 * blocks under `zones`.
 */
function pageDocument() {
  return {
    root: {
      props: {
        title: "Home",
        layout: {
          desktop: { display: "flex", flexDirection: "column" },
          cssId: "page-root",
        },
        size: { desktop: { maxWidth: "72rem" } },
        spacing: {
          desktop: { marginTop: "1rem" },
          mobile: { paddingLeft: "0.5rem" },
        },
      },
    },
    content: [
      {
        type: "Button",
        props: {
          id: "button-1",
          button: {
            variant: "primary",
            link: {
              type: "external",
              url: "https://example.com/",
              label: "Read more",
            },
          },
          typography: {
            desktop: { fontSize: "1.25rem", fontWeight: "600" },
            mobile: { fontSize: "1rem" },
          },
          decoration: {
            desktop: { backgroundColor: "#111111" },
            tablet: { borderTopWidth: "1px" },
          },
        },
      },
      {
        type: "Container",
        props: {
          id: "container-1",
          items: [
            {
              type: "Text",
              props: {
                id: "text-1",
                text: "<p>Hello</p>",
                spacing: { desktop: { paddingTop: "0.5rem" } },
              },
            },
          ],
        },
      },
    ],
    zones: {
      "page-footer": [
        {
          type: "Copyright",
          props: {
            id: "copyright-1",
            content: { showYear: false },
            typography: { mobile: { fontSize: "0.75rem" } },
          },
        },
      ],
    },
  };
}

const migratedPage = {
  root: {
    props: {
      title: "Home",
      styles: {
        base: {
          layout: {
            desktop: { display: "flex", flexDirection: "column" },
            cssId: "page-root",
          },
          size: { desktop: { maxWidth: "72rem" } },
          spacing: {
            desktop: { marginTop: "1rem" },
            mobile: { paddingLeft: "0.5rem" },
          },
        },
      },
    },
  },
  content: [
    {
      type: "Button",
      props: {
        id: "button-1",
        button: {
          variant: "primary",
          link: {
            type: "external",
            url: "https://example.com/",
            label: "Read more",
          },
        },
        styles: {
          base: {
            typography: {
              desktop: { fontSize: "1.25rem", fontWeight: "600" },
              mobile: { fontSize: "1rem" },
            },
            decoration: {
              desktop: { backgroundColor: "#111111" },
              tablet: { borderTopWidth: "1px" },
            },
          },
        },
      },
    },
    {
      type: "Container",
      props: {
        id: "container-1",
        items: [
          {
            type: "Text",
            props: {
              id: "text-1",
              text: "<p>Hello</p>",
              styles: {
                base: { spacing: { desktop: { paddingTop: "0.5rem" } } },
              },
            },
          },
        ],
      },
    },
  ],
  zones: {
    "page-footer": [
      {
        type: "Copyright",
        props: {
          id: "copyright-1",
          content: { showYear: false },
          styles: {
            base: { typography: { mobile: { fontSize: "0.75rem" } } },
          },
        },
      },
    ],
  },
};

describe("migrateStyleBase", () => {
  it("moves every style group of the root, blocks, nested slots and zones under styles.base", () => {
    const result = migrateStyleBase(pageDocument());

    expect(result.data).toEqual(migratedPage);
    expect(result.changes).toEqual([
      {
        componentType: "root",
        componentId: undefined,
        moved: ["layout", "size", "spacing"],
        superseded: [],
      },
      {
        componentType: "Button",
        componentId: "button-1",
        moved: ["typography", "decoration"],
        superseded: [],
      },
      {
        componentType: "Text",
        componentId: "text-1",
        moved: ["spacing"],
        superseded: [],
      },
      {
        componentType: "Copyright",
        componentId: "copyright-1",
        moved: ["typography"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("is idempotent: a second run produces the same document and no changes", () => {
    const first = migrateStyleBase(pageDocument());
    const second = migrateStyleBase(first.data);

    expect(second.data).toEqual(first.data);
    expect(second.changes).toEqual([]);
    expect(second.warnings).toEqual([]);
  });

  it("leaves an already migrated document unchanged", () => {
    const result = migrateStyleBase(migratedPage);

    expect(result.data).toEqual(migratedPage);
    expect(result.changes).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("does not mutate the input document", () => {
    const input = pageDocument();
    const snapshot = structuredClone(input);

    migrateStyleBase(input);

    expect(input).toEqual(snapshot);
  });

  it("preserves unknown block types, content and component props", () => {
    const input = {
      root: { props: { title: "Home", siteName: "Acme" } },
      content: [
        {
          type: "Mystery",
          props: {
            id: "mystery-1",
            settings: { nested: true },
            items: [
              {
                type: "Text",
                props: { id: "text-1", text: "Hello" },
              },
            ],
            layout: { desktop: { display: "grid" } },
            decoration: { desktop: { opacity: "0.5" } },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data).toEqual({
      root: { props: { title: "Home", siteName: "Acme" } },
      content: [
        {
          type: "Mystery",
          props: {
            id: "mystery-1",
            settings: { nested: true },
            items: [
              {
                type: "Text",
                props: { id: "text-1", text: "Hello" },
              },
            ],
            styles: {
              base: {
                layout: { desktop: { display: "grid" } },
                decoration: { desktop: { opacity: "0.5" } },
              },
            },
          },
        },
      ],
    });
    expect(result.changes).toEqual([
      {
        componentType: "Mystery",
        componentId: "mystery-1",
        moved: ["layout", "decoration"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("migrates empty authored style groups as empty objects", () => {
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Text",
          props: { id: "text-1", size: {}, spacing: {} },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data.content[0]?.props).toEqual({
      id: "text-1",
      styles: { base: { size: {}, spacing: {} } },
    });
    expect(result.changes).toEqual([
      {
        componentType: "Text",
        componentId: "text-1",
        moved: ["size", "spacing"],
        superseded: [],
      },
    ]);
  });

  it("keeps existing styles.base groups, states and unknown style keys around moved legacy groups", () => {
    const canonicalLayout = {
      desktop: { display: "block", rowGap: "1rem" },
    };
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Button",
          props: {
            id: "button-1",
            layout: { desktop: { display: "flex" } },
            typography: { desktop: { fontSize: "2rem" } },
            styles: {
              base: {
                layout: canonicalLayout,
                spacing: { desktop: { paddingTop: "4px" } },
              },
              states: {
                hover: {
                  decoration: {
                    values: { desktop: { backgroundColor: "#000000" } },
                    transitionDuration: 0.2,
                  },
                },
              },
            },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data.content[0]?.props).toEqual({
      id: "button-1",
      styles: {
        base: {
          layout: canonicalLayout,
          spacing: { desktop: { paddingTop: "4px" } },
          typography: { desktop: { fontSize: "2rem" } },
        },
        states: {
          hover: {
            decoration: {
              values: { desktop: { backgroundColor: "#000000" } },
              transitionDuration: 0.2,
            },
          },
        },
      },
    });
    expect(result.changes).toEqual([
      {
        componentType: "Button",
        componentId: "button-1",
        moved: ["typography"],
        superseded: ["layout"],
      },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("preserves and reports malformed legacy style values without aborting the rest", () => {
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Text",
          props: { id: "string-size", size: "12rem" },
        },
        {
          type: "Text",
          props: { id: "unknown-key", spacing: { fluid: true } },
        },
        {
          type: "Text",
          props: { id: "non-object-rung", typography: { desktop: "large" } },
        },
        {
          type: "Text",
          props: { id: "null-decoration", decoration: null },
        },
        {
          type: "Text",
          props: { id: "array-layout", layout: [] },
        },
        {
          type: "Text",
          props: {
            id: "layout-unknown-key",
            layout: { desktop: { display: "flex" }, fluid: {} },
          },
        },
        {
          type: "Text",
          props: {
            id: "layout-non-object-rung",
            layout: { desktop: "flex" },
          },
        },
        {
          type: "Text",
          props: {
            id: "layout-bad-css-id",
            layout: { cssId: 7 },
          },
        },
        {
          type: "Text",
          props: {
            id: "partially-malformed",
            size: "12rem",
            spacing: { desktop: { marginTop: "1rem" } },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    const content = result.data.content as { props: Record<string, unknown> }[];

    expect(content[0]?.props).toEqual({ id: "string-size", size: "12rem" });
    expect(content[3]?.props).toEqual({
      id: "null-decoration",
      decoration: null,
    });
    expect(content[8]?.props).toEqual({
      id: "partially-malformed",
      size: "12rem",
      styles: { base: { spacing: { desktop: { marginTop: "1rem" } } } },
    });
    expect(result.changes).toEqual([
      {
        componentType: "Text",
        componentId: "partially-malformed",
        moved: ["spacing"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([
      {
        componentType: "Text",
        componentId: "string-size",
        reason: "size is not a responsive map; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "unknown-key",
        reason: "spacing is not a responsive map; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "non-object-rung",
        reason: "typography.desktop is not an object; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "null-decoration",
        reason: "decoration is not a responsive map; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "array-layout",
        reason: "layout is not an object; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "layout-unknown-key",
        reason: "layout.fluid is not a recognized key; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "layout-non-object-rung",
        reason: "layout.desktop is not an object; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "layout-bad-css-id",
        reason: "layout.cssId is not a string; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "partially-malformed",
        reason: "size is not a responsive map; left unchanged",
      },
    ]);
  });

  it("preserves and reports malformed or unrecognized existing style data", () => {
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Text",
          props: { id: "styles-string", layout: { desktop: {} }, styles: "bad" },
        },
        {
          type: "Text",
          props: {
            id: "base-string",
            layout: { desktop: {} },
            styles: { base: "bad" },
          },
        },
        {
          type: "Text",
          props: {
            id: "canonical-group-malformed",
            decoration: { desktop: { opacity: "0.5" } },
            styles: { base: { decoration: "bad" } },
          },
        },
        {
          type: "Text",
          props: {
            id: "unknown-group",
            styles: { base: { shadow: { desktop: { boxShadow: "1px" } } } },
          },
        },
        {
          type: "Text",
          props: {
            id: "unknown-style-key",
            styles: { themes: { dark: true } },
          },
        },
        {
          type: "Text",
          props: {
            id: "malformed-states",
            spacing: { desktop: { marginTop: "1rem" } },
            styles: { states: "bad" },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    const content = result.data.content as { props: Record<string, unknown> }[];
    expect(content[0]?.props).toEqual({
      id: "styles-string",
      layout: { desktop: {} },
      styles: "bad",
    });
    expect(content[1]?.props).toEqual({
      id: "base-string",
      layout: { desktop: {} },
      styles: { base: "bad" },
    });
    expect(content[2]?.props).toEqual({
      id: "canonical-group-malformed",
      decoration: { desktop: { opacity: "0.5" } },
      styles: { base: { decoration: "bad" } },
    });
    expect(content[3]?.props).toEqual({
      id: "unknown-group",
      styles: { base: { shadow: { desktop: { boxShadow: "1px" } } } },
    });
    expect(content[4]?.props).toEqual({
      id: "unknown-style-key",
      styles: { themes: { dark: true } },
    });
    expect(content[5]?.props).toEqual({
      id: "malformed-states",
      styles: {
        base: { spacing: { desktop: { marginTop: "1rem" } } },
        states: "bad",
      },
    });
    expect(result.changes).toEqual([
      {
        componentType: "Text",
        componentId: "malformed-states",
        moved: ["spacing"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([
      {
        componentType: "Text",
        componentId: "styles-string",
        reason: "styles is not an object; style props left unchanged",
      },
      {
        componentType: "Text",
        componentId: "base-string",
        reason: "styles.base is not an object; style props left unchanged",
      },
      {
        componentType: "Text",
        componentId: "canonical-group-malformed",
        reason: "styles.base.decoration is not a responsive map; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "unknown-group",
        reason:
          "styles.base.shadow is not a recognized style group; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "unknown-style-key",
        reason: "styles.themes is not a recognized style key; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "malformed-states",
        reason: "styles.states is not an object; left unchanged",
      },
    ]);
  });

  it("reports malformed or unrecognized state overrides without discarding them", () => {
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Text",
          props: {
            id: "unknown-state",
            styles: {
              states: {
                focus: {
                  decoration: {
                    values: { desktop: { backgroundColor: "#000000" } },
                  },
                },
              },
            },
          },
        },
        {
          type: "Text",
          props: {
            id: "unknown-state-group",
            styles: {
              states: {
                hover: {
                  shadow: { values: { desktop: {} } },
                  decoration: {
                    values: { desktop: { backgroundColor: "#000000" } },
                  },
                },
              },
            },
          },
        },
        {
          type: "Text",
          props: {
            id: "malformed-state-values",
            styles: {
              states: {
                hover: {
                  decoration: { values: { desktop: "bad" } },
                },
              },
            },
          },
        },
        {
          type: "Text",
          props: {
            id: "malformed-state-duration",
            styles: {
              states: {
                hover: {
                  decoration: { transitionDuration: "fast" },
                },
              },
            },
          },
        },
        {
          type: "Text",
          props: {
            id: "unknown-state-key",
            styles: {
              states: {
                hover: {
                  decoration: { timing: "ease" },
                },
              },
            },
          },
        },
        {
          type: "Text",
          props: {
            id: "state-string",
            styles: { states: { hover: "bad" } },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data).toEqual(input);
    expect(result.changes).toEqual([]);
    expect(result.warnings).toEqual([
      {
        componentType: "Text",
        componentId: "unknown-state",
        reason:
          "styles.states.focus is not a recognized style state; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "unknown-state-group",
        reason:
          "styles.states.hover.shadow is not an eligible style group; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "malformed-state-values",
        reason:
          "styles.states.hover.decoration.values.desktop is not an object; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "malformed-state-duration",
        reason:
          "styles.states.hover.decoration.transitionDuration is not a number; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "unknown-state-key",
        reason:
          "styles.states.hover.decoration.timing is not a recognized key; left unchanged",
      },
      {
        componentType: "Text",
        componentId: "state-string",
        reason: "styles.states.hover is not an object; left unchanged",
      },
    ]);
  });

  it("leaves an unrelated component prop with a props-shaped payload untouched", () => {
    const payload = {
      props: {
        layout: { desktop: { display: "flex" } },
        spacing: { desktop: { paddingTop: "8px" } },
      },
    };
    const input = {
      root: { props: {} },
      content: [
        {
          type: "Mystery",
          props: {
            id: "mystery-1",
            settings: { widget: payload },
            layout: { desktop: { display: "block" } },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data).toEqual({
      root: { props: {} },
      content: [
        {
          type: "Mystery",
          props: {
            id: "mystery-1",
            settings: { widget: payload },
            styles: { base: { layout: { desktop: { display: "block" } } } },
          },
        },
      ],
    });
    expect(result.changes).toEqual([
      {
        componentType: "Mystery",
        componentId: "mystery-1",
        moved: ["layout"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("skips malformed component data without aborting the rest", () => {
    const input = {
      root: { props: null },
      content: [
        { type: "Text", props: "not an object" },
        { type: "Text" },
        { type: "Text", props: ["not", "an", "object"] },
        null,
        "not a block",
        {
          type: "Button",
          props: {
            id: "button-1",
            typography: { desktop: { fontSize: "1rem" } },
          },
        },
      ],
    };

    const result = migrateStyleBase(input);

    expect(result.data.root.props).toBeNull();
    const content = result.data.content as { props?: Record<string, unknown> }[];
    expect(content.at(-1)?.props).toEqual({
      id: "button-1",
      styles: { base: { typography: { desktop: { fontSize: "1rem" } } } },
    });
    expect(result.changes).toEqual([
      {
        componentType: "Button",
        componentId: "button-1",
        moved: ["typography"],
        superseded: [],
      },
    ]);
    expect(result.warnings).toEqual([]);
  });
});
