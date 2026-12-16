import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PuckStyles } from "../utils/style-tree";

import { renderButtonBlock } from "../blocks/Button/render";
import { renderContainerBlock } from "../blocks/Container/render";
import { renderHeadingBlock } from "../blocks/Heading/render";
import { renderTextBlock } from "../blocks/Text/render";
import { config as pageEditorConfig } from "../config";
import { gateEditorConfig } from "../editor/text-edit-mode/text-edit-gate";
import { renderComponentConfigs } from "../render-config";
import { BREAKPOINTS } from "../utils/breakpoints";

import { declarations, readPuckBaseRules, type Rule } from "./helpers/css-rules";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const HOVER_STYLES: PuckStyles = {
  base: {
    decoration: {
      desktop: {
        backgroundColor: "#111111",
        opacity: "0.9",
        borderTopWidth: "2px",
      },
    },
  },
  states: {
    hover: {
      decoration: {
        values: {
          desktop: { backgroundColor: "#000000" },
          tablet: { opacity: "0.5" },
        },
        transitionDuration: 0.35,
      },
    },
  },
};

function rootTag(html: string) {
  return html.slice(0, html.indexOf(">") + 1);
}

const SlotStub: SlotComponent = (props) => (
  <div {...(props as Record<string, unknown>)} />
);

function renderText(styles?: PuckStyles) {
  return renderToStaticMarkup(
    renderTextBlock({ id: "text", text: "Hello", styles, puck: PUCK }),
  );
}

describe("Decoration hover render", () => {
  it("emits sparse responsive state variables on the block root", () => {
    const html = renderText(HOVER_STYLES);
    const root = rootTag(html);

    expect(root).toContain("--bgc-d:#111111");
    expect(root).toContain("--bgc-h-d:#000000");
    expect(root).toContain("--op-h-t:0.5");
    expect(root).toContain("--deco-transition-duration:0.35s");
    expect(root).not.toContain("--op-h-d");
    expect(root).not.toContain("--bgc-h-t");
    expect(root).not.toContain("--btw-h");
  });

  it("keeps normal output free of hover variables when no override exists", () => {
    const baseOnly = renderText({
      base: {
        decoration: { desktop: { backgroundColor: "#111111" } },
      },
    });

    expect(baseOnly).toContain("--bgc-d:#111111");
    expect(baseOnly).not.toContain("--bgc-h-");
    expect(baseOnly).not.toContain("--deco-transition-duration");
  });

  it("adds the decoration scope when only a hover override is authored", () => {
    const html = renderText({
      states: {
        hover: {
          decoration: { values: { desktop: { opacity: "0.5" } } },
        },
      },
    });

    expect(rootTag(html)).toContain("puck-deco");
    expect(rootTag(html)).not.toContain("--bgc-d:");
    expect(rootTag(html)).toContain("--op-h-d:0.5");
  });

  it("renders the same saved hover values in editor and public configs", () => {
    const editorRender = gateEditorConfig(pageEditorConfig).components.Text
      ?.render as unknown as (props: Record<string, unknown>) => React.ReactNode;
    const publicRender = renderComponentConfigs.Text?.render as unknown as (
      props: Record<string, unknown>,
    ) => React.ReactNode;
    const publicHtml = renderToStaticMarkup(
      publicRender({
        id: "text",
        text: "Hello",
        styles: HOVER_STYLES,
        puck: { ...PUCK, dragRef: null },
      }),
    );
    const editorHtml = renderToStaticMarkup(
      editorRender({
        id: "text",
        text: "Hello",
        styles: HOVER_STYLES,
        puck: { ...PUCK, isEditing: true, dragRef: () => undefined },
      }),
    );

    expect(editorHtml).toBe(publicHtml);
    expect(editorHtml).toContain("--bgc-h-d:#000000");
  });

  it("applies the same state pipeline to representative decorated blocks", () => {
    const cases: Array<{ name: string; html: string }> = [
      {
        name: "Heading",
        html: renderToStaticMarkup(
          renderHeadingBlock({
            id: "heading",
            text: "Hello",
            level: "h2",
            styles: HOVER_STYLES,
            puck: PUCK,
          }),
        ),
      },
      {
        name: "Container",
        html: renderToStaticMarkup(
          renderContainerBlock({
            id: "container",
            items: SlotStub,
            styles: HOVER_STYLES,
            puck: PUCK,
          }),
        ),
      },
      {
        name: "Button",
        html: renderToStaticMarkup(
          renderButtonBlock({
            id: "button",
            button: {
              link: { type: "external", url: "/", label: "Go" },
            },
            styles: HOVER_STYLES,
            puck: PUCK,
          }),
        ),
      },
    ];

    for (const testCase of cases) {
      const root = rootTag(testCase.html);
      expect(root, testCase.name).toContain("--bgc-h-d:#000000");
      expect(root, testCase.name).toContain("--op-h-t:0.5");
      expect(root, testCase.name).toContain("--deco-transition-duration:0.35s");
    }
  });

  it("clamps the authored transition duration to 0-2 seconds", () => {
    const over = renderText({
      states: {
        hover: {
          decoration: { transitionDuration: 5 },
        },
      },
    });
    expect(over).toContain("--deco-transition-duration:2s");

    const under = renderText({
      states: {
        hover: {
          decoration: { transitionDuration: -1 },
        },
      },
    });
    expect(under).toContain("--deco-transition-duration:0s");
  });

  it("keeps Button variant defaults beneath an authored hover override", () => {
    const root = rootTag(
      renderToStaticMarkup(
        renderButtonBlock({
          id: "button",
          button: {
            variant: "outline",
            link: { type: "external", url: "/", label: "Go" },
          },
          styles: {
            states: {
              hover: {
                decoration: {
                  values: { desktop: { backgroundColor: "#000000" } },
                },
              },
            },
          },
          puck: PUCK,
        }),
      ),
    );

    expect(root).toContain("puck-button-outline");
    expect(root).toContain("--bgc-h-d:#000000");
  });
});

const DECORATION_HOVER_PROPERTIES = [
  "opacity",
  "background-color",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-style",
  "border-color",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
];

const DECORATION_VAR_PREFIX: Record<string, string> = {
  opacity: "--op",
  "background-color": "--bgc",
  "border-top-width": "--btw",
  "border-right-width": "--brw",
  "border-bottom-width": "--bbw",
  "border-left-width": "--blw",
  "border-style": "--bs",
  "border-color": "--bc",
  "border-top-left-radius": "--rtl",
  "border-top-right-radius": "--rtr",
  "border-bottom-left-radius": "--rbl",
  "border-bottom-right-radius": "--rbr",
};

const ANIMATABLE_DECORATION_PROPERTIES = [
  "opacity",
  "background-color",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-color",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-left-radius",
  "border-bottom-right-radius",
];

const TABLET_MEDIA = `@media (max-width: ${BREAKPOINTS.tablet.maxWidth}px)`;
const MOBILE_MEDIA = `@media (max-width: ${BREAKPOINTS.mobile.maxWidth}px)`;

function selectorsOf(rule: Rule) {
  return rule.selector.split(",").map((part) => part.trim());
}

const PUBLISHED_HOVER_SELECTOR =
  ".puck-deco:not([data-puck-component]):not(span.puck-button):hover";

function isDecorationHoverRule(rule: Rule) {
  return selectorsOf(rule).some(
    (selector) => selector.includes(".puck-deco") && selector.includes(":hover"),
  );
}

function splitTopLevel(value: string) {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "(") depth += 1;
    else if (value[index] === ")") depth -= 1;
    else if (value[index] === "," && depth === 0) {
      parts.push(value.slice(start, index));
      start = index + 1;
    }
  }

  parts.push(value.slice(start));
  return parts;
}

function matchingParen(value: string, openIndex: number) {
  let depth = 0;

  for (let index = openIndex; index < value.length; index += 1) {
    if (value[index] === "(") depth += 1;
    if (value[index] === ")" && --depth === 0) return index;
  }

  throw new Error(`Unbalanced parentheses in "${value}"`);
}

function varChain(value: string) {
  const declaration = value.replace(/!important\s*$/, "").trim();

  const read = (node: string): { names: string[]; tail: string } => {
    if (!node.startsWith("var(")) {
      if (splitTopLevel(node).length > 1) {
        throw new Error(`"${declaration}" has a comma-separated list`);
      }
      return { names: [], tail: node };
    }

    const close = matchingParen(node, 3);
    if (close !== node.length - 1) {
      throw new Error(`"${declaration}" has tokens after its var() chain`);
    }

    const args = splitTopLevel(node.slice(4, close));
    if (args.length > 2) {
      throw new Error(`"${declaration}" passes too many values to one var()`);
    }

    if (args.length === 1) {
      return { names: [args[0].trim()], tail: "" };
    }

    const inner = read(args[1].trim());
    return { names: [args[0].trim(), ...inner.names], tail: inner.tail };
  };

  return read(declaration);
}

const rules = readPuckBaseRules();

function hoverRule(media: string | null) {
  const rule = rules.find(
    (candidate) => candidate.media === media && isDecorationHoverRule(candidate),
  );
  if (!rule) {
    throw new Error(`No decoration hover rule for media ${media ?? "none"}`);
  }
  return rule;
}

describe("Decoration hover stylesheet", () => {
  it("puts the published pseudo-class and editor preview marker on the block root", () => {
    for (const media of [null, TABLET_MEDIA, MOBILE_MEDIA]) {
      expect(selectorsOf(hoverRule(media))).toEqual([
        PUBLISHED_HOVER_SELECTOR,
        '.puck-deco[data-puck-state="hover"]',
      ]);
    }

    // The published state belongs to a real control, not a target-less Button
    // text fallback; the canvas uses only the editor marker.
    expect(PUBLISHED_HOVER_SELECTOR).toContain(":not([data-puck-component])");
    expect(PUBLISHED_HOVER_SELECTOR).toContain(":not(span.puck-button)");
  });

  it("applies every Decoration property at each breakpoint", () => {
    for (const media of [null, TABLET_MEDIA, MOBILE_MEDIA]) {
      expect([...declarations(hoverRule(media)).keys()]).toEqual(
        DECORATION_HOVER_PROPERTIES,
      );
    }
  });

  it("nests the state overrides ahead of the base ladder at every rung", () => {
    const desktop = varChain(
      declarations(hoverRule(null)).get("background-color")!,
    );
    expect(desktop).toEqual({
      names: ["--bgc-h-d", "--bgc-d"],
      tail: "",
    });

    const tablet = varChain(
      declarations(hoverRule(TABLET_MEDIA)).get("background-color")!,
    );
    expect(tablet.names).toEqual([
      "--bgc-h-t",
      "--bgc-h-d",
      "--bgc-t",
      "--bgc-d",
    ]);

    const mobile = varChain(
      declarations(hoverRule(MOBILE_MEDIA)).get("background-color")!,
    );
    expect(mobile.names).toEqual([
      "--bgc-h-m",
      "--bgc-h-t",
      "--bgc-h-d",
      "--bgc-m",
      "--bgc-t",
      "--bgc-d",
    ]);

    expect(
      varChain(declarations(hoverRule(null)).get("border-top-width")!).tail,
    ).toBe("0");
  });

  it("never redefines a base variable under the state", () => {
    for (const rule of rules.filter(isDecorationHoverRule)) {
      for (const property of declarations(rule).keys()) {
        expect(property.startsWith("--")).toBe(false);
      }
    }
  });

  it("resets the state variables locally so an ancestor cannot leak them", () => {
    const baseRule = rules.find(
      (rule) =>
        rule.media === null &&
        selectorsOf(rule).includes(".puck-deco") &&
        declarations(rule).has("--bgc-d"),
    );
    if (!baseRule) throw new Error("No .puck-deco reset rule");

    const resets = declarations(baseRule);

    for (const property of DECORATION_HOVER_PROPERTIES) {
      const prefix = DECORATION_VAR_PREFIX[property];

      for (const suffix of ["d", "t", "m"]) {
        expect(resets.get(`${prefix}-h-${suffix}`), `${prefix}-h-${suffix}`).toBe(
          "initial",
        );
      }
    }

    expect(resets.get("--deco-transition-duration")).toBe("initial");
  });

  it("transitions only animatable Decoration properties with a 0.2s default", () => {
    const baseRule = rules.find(
      (rule) =>
        rule.media === null &&
        selectorsOf(rule).includes(".puck-deco") &&
        declarations(rule).has("transition-property"),
    );
    if (!baseRule) throw new Error("No .puck-deco transition rule");

    const declarationsOfRule = declarations(baseRule);
    expect(
      declarationsOfRule
        .get("transition-property")
        ?.split(",")
        .map((property) => property.trim()),
    ).toEqual(ANIMATABLE_DECORATION_PROPERTIES);
    expect(declarationsOfRule.get("transition-duration")).toBe(
      "var(--deco-transition-duration, 0.2s)",
    );
  });

  it("respects prefers-reduced-motion", () => {
    const reduced = rules.find(
      (rule) =>
        rule.media === "@media (prefers-reduced-motion: reduce)" &&
        selectorsOf(rule).includes(".puck-deco"),
    );
    if (!reduced) throw new Error("No reduced-motion .puck-deco rule");

    expect(declarations(reduced).get("transition")).toBe("none");
  });
});
