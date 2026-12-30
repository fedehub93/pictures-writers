import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PuckStyles } from "@/puck/utils/style-tree";

/**
 * The glyph loads lazily, so static markup would only have the empty svg
 * shell. A plain `svg` keeps the assertion on the element the block owns.
 */
vi.mock("@/puck/blocks/Icon/ui/icon-glyph", () => ({
  IconGlyph: ({
    name: _name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

import { renderBrandBlock } from "@/puck/blocks/Brand/render";
import { renderButtonBlock } from "@/puck/blocks/Button/render";
import { renderContainerBlock } from "@/puck/blocks/Container/render";
import { renderCopyrightBlock } from "@/puck/blocks/Copyright/render";
import { renderHeadingBlock } from "@/puck/blocks/Heading/render";
import { renderIconBlock } from "@/puck/blocks/Icon/render";
import { renderLatestPostsBlock } from "@/puck/blocks/LatestPosts/render";
import { renderLinkListBlock } from "@/puck/blocks/LinkList/render";
import { renderReviewsBlock } from "@/puck/blocks/Reviews/render";
import { renderTextBlock } from "@/puck/blocks/Text/render";
import { config as pageEditorConfig } from "@/puck/config";
import { gateEditorConfig } from "@/puck/editor/text-edit-mode/text-edit-gate";
import { renderComponentConfigs } from "@/puck/render-config";
import { BREAKPOINTS } from "@/puck/utils/breakpoints";

import {
  declarations,
  readPuckBaseRules,
  type Rule,
} from "@/puck/__tests__/helpers/css-rules";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const HOVER_STYLES: PuckStyles = {
  base: {
    typography: {
      desktop: {
        fontSize: "1rem",
        fontWeight: "400",
        color: "#111111",
        textTransform: "uppercase",
      },
    },
  },
  states: {
    hover: {
      typography: {
        values: {
          desktop: {
            color: "#00ff00",
            fontSize: "1.25rem",
            textTransform: "capitalize",
          },
          tablet: { letterSpacing: "0.05em" },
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

describe("Typography hover render", () => {
  it("emits sparse responsive state variables on the block root", () => {
    const html = renderText(HOVER_STYLES);
    const root = rootTag(html);

    expect(root).toContain("--fs-d:1rem");
    expect(root).toContain("--fw-d:400");
    expect(root).toContain("--tc-d:#111111");
    expect(root).toContain("--tt-d:uppercase");
    expect(root).toContain("--tc-h-d:#00ff00");
    expect(root).toContain("--fs-h-d:1.25rem");
    expect(root).toContain("--tt-h-d:capitalize");
    expect(root).toContain("--ls-h-t:0.05em");
    expect(root).toContain("--typo-transition-duration:0.35s");
    expect(root).not.toContain("--fw-h-d");
    expect(root).not.toContain("--tc-h-t");
    expect(root).not.toContain("--fs-h-t");
    expect(root).not.toContain("--lh-h-d");
  });

  it("keeps normal output free of hover variables when no override exists", () => {
    const baseOnly = renderText({
      base: {
        typography: { desktop: { color: "#111111" } },
      },
    });

    expect(baseOnly).toContain("--tc-d:#111111");
    expect(baseOnly).not.toContain("--tc-h-");
    expect(baseOnly).not.toContain("--typo-transition-duration");
  });

  it("emits hover variables when only a hover override is authored", () => {
    const html = renderText({
      states: {
        hover: {
          typography: { values: { desktop: { color: "#00ff00" } } },
        },
      },
    });

    expect(rootTag(html)).toContain("--tc-h-d:#00ff00");
    expect(rootTag(html)).not.toContain("--tc-d:");
  });

  it("keeps the base line height when Hover changes only a font-size preset", () => {
    const root = rootTag(
      renderText({
        base: {
          typography: { desktop: { lineHeight: "1.6" } },
        },
        states: {
          hover: {
            typography: { values: { desktop: { fontSize: "1.5rem" } } },
          },
        },
      }),
    );

    expect(root).toContain("--lh-d:1.6");
    expect(root).toContain("--fs-h-d:1.5rem");
    expect(root).not.toContain("--lh-h-d");
  });

  it("emits an explicit line height authored in Hover", () => {
    const root = rootTag(
      renderText({
        base: {
          typography: { desktop: { lineHeight: "1.6" } },
        },
        states: {
          hover: {
            typography: {
              values: { desktop: { lineHeight: "1.2" } },
            },
          },
        },
      }),
    );

    expect(root).toContain("--lh-h-d:1.2");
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
    expect(editorHtml).toContain("--tc-h-d:#00ff00");
  });

  it("applies the same state pipeline to every Typography block", () => {
    const cases: Array<{ name: string; html: string }> = [
      {
        name: "Text",
        html: renderText(HOVER_STYLES),
      },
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
      {
        name: "Icon",
        html: renderToStaticMarkup(
          renderIconBlock({
            id: "icon",
            icon: { name: "star" },
            styles: HOVER_STYLES,
            puck: PUCK,
          }),
        ),
      },
      {
        name: "Brand",
        html: renderToStaticMarkup(
          renderBrandBlock({
            content: { showSiteName: true, showLogo: false },
            siteName: "Acme",
            styles: HOVER_STYLES,
          }),
        ),
      },
      {
        name: "Copyright",
        html: renderToStaticMarkup(
          renderCopyrightBlock({
            content: { showYear: false },
            siteName: "Acme",
            styles: HOVER_STYLES,
          }),
        ),
      },
      {
        name: "LinkList",
        html: renderToStaticMarkup(
          renderLinkListBlock({
            content: { title: "Resources", links: [] },
            styles: HOVER_STYLES,
          }),
        ),
      },
      {
        name: "LatestPosts",
        html: renderToStaticMarkup(
          renderLatestPostsBlock({
            content: {},
            items: [],
            editing: true,
            styles: HOVER_STYLES,
          }),
        ),
      },
      {
        name: "Reviews",
        html: renderToStaticMarkup(
          renderReviewsBlock({
            content: {},
            items: [],
            editing: true,
            styles: HOVER_STYLES,
          }),
        ),
      },
    ];

    for (const testCase of cases) {
      const root = rootTag(testCase.html);
      expect(root, testCase.name).toContain("--tc-h-d:#00ff00");
      expect(root, testCase.name).toContain("--tt-d:uppercase");
      expect(root, testCase.name).toContain("--tt-h-d:capitalize");
      expect(root, testCase.name).toContain("--ls-h-t:0.05em");
      expect(root, testCase.name).toContain("--typo-transition-duration:0.35s");
    }
  });

  it("clamps the authored transition duration to 0-2 seconds", () => {
    const over = renderText({
      states: {
        hover: {
          typography: { transitionDuration: 5 },
        },
      },
    });
    expect(over).toContain("--typo-transition-duration:2s");

    const under = renderText({
      states: {
        hover: {
          typography: { transitionDuration: -1 },
        },
      },
    });
    expect(under).toContain("--typo-transition-duration:0s");
  });

  it("keeps Button Variant defaults beneath an authored typography hover override", () => {
    const root = rootTag(
      renderToStaticMarkup(
        renderButtonBlock({
          id: "button",
          button: {
            variant: "outline",
            link: { type: "external", url: "/", label: "Go" },
          },
          styles: {
            base: {
              typography: { desktop: { fontSize: "1rem" } },
            },
            states: {
              hover: {
                typography: {
                  values: { desktop: { color: "#000000" } },
                },
              },
            },
          },
          puck: PUCK,
        }),
      ),
    );

    const outlineRule = readPuckBaseRules().find(
      (rule) =>
        rule.media === null &&
        rule.selector
          .split(",")
          .map((part) => part.trim())
          .includes(".puck-button-outline"),
    );
    if (!outlineRule) throw new Error("No .puck-button-outline rule");
    const variantDeclarations = declarations(outlineRule);

    expect(root).toContain("puck-button-outline");
    expect(root).toContain("--fs-d:1rem");
    expect(root).toContain("--tc-h-d:#000000");
    expect(root).not.toContain("--tc-d:");
    expect(root).not.toContain("--bgc-h-");
    expect(variantDeclarations.get("--tc-d")).toBe("var(--foreground)");
    expect(variantDeclarations.get("--bgc-h-d")).toBe("var(--accent)");
  });

  it("keeps Button Variant defaults untouched when no typography hover exists", () => {
    const root = rootTag(
      renderToStaticMarkup(
        renderButtonBlock({
          id: "button",
          button: {
            variant: "ghost",
            link: { type: "external", url: "/", label: "Go" },
          },
          styles: {
            base: {
              typography: { desktop: { fontSize: "1.125rem" } },
            },
          },
          puck: PUCK,
        }),
      ),
    );

    expect(root).toContain("puck-button-ghost");
    expect(root).toContain("--fs-d:1.125rem");
    expect(root).not.toContain("--tc-d:");
    expect(root).not.toContain("--fw-d:");
    expect(root).not.toContain("-h-");
    expect(root).not.toContain("--bgc-h-");
  });
});

const TYPOGRAPHY_HOVER_PROPERTIES = [
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-transform",
  "color",
];

const TYPOGRAPHY_VAR_PREFIX: Record<string, string> = {
  "font-family": "--ff",
  "font-size": "--fs",
  "font-weight": "--fw",
  "line-height": "--lh",
  "letter-spacing": "--ls",
  "text-align": "--ta",
  "text-transform": "--tt",
  color: "--tc",
};

const ANIMATABLE_TYPOGRAPHY_PROPERTIES = [
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "color",
];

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

const PUBLISHED_TYPOGRAPHY_HOVER_SELECTOR =
  ".puck-typo:not([data-puck-component]):not(span.puck-button):hover";

function isTypographyHoverRule(rule: Rule) {
  return selectorsOf(rule).some(
    (selector) => selector.includes(".puck-typo") && selector.includes(":hover"),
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
    (candidate) => candidate.media === media && isTypographyHoverRule(candidate),
  );
  if (!rule) {
    throw new Error(`No typography hover rule for media ${media ?? "none"}`);
  }
  return rule;
}

describe("Typography hover stylesheet", () => {
  it("puts the published pseudo-class and editor preview marker on the block root", () => {
    for (const media of [null, TABLET_MEDIA, MOBILE_MEDIA]) {
      expect(selectorsOf(hoverRule(media))).toEqual([
        PUBLISHED_TYPOGRAPHY_HOVER_SELECTOR,
        '.puck-typo[data-puck-state="hover"]',
      ]);
    }

    expect(PUBLISHED_TYPOGRAPHY_HOVER_SELECTOR).toContain(
      ":not([data-puck-component])",
    );
    expect(PUBLISHED_TYPOGRAPHY_HOVER_SELECTOR).toContain(
      ":not(span.puck-button)",
    );
  });

  it("applies every Typography property at each breakpoint", () => {
    for (const media of [null, TABLET_MEDIA, MOBILE_MEDIA]) {
      expect([...declarations(hoverRule(media)).keys()]).toEqual(
        TYPOGRAPHY_HOVER_PROPERTIES,
      );
    }
  });

  it("nests the state overrides ahead of the base ladder at every rung", () => {
    const desktop = varChain(declarations(hoverRule(null)).get("color")!);
    expect(desktop).toEqual({
      names: ["--tc-h-d", "--tc-d"],
      tail: "",
    });

    const tablet = varChain(
      declarations(hoverRule(TABLET_MEDIA)).get("font-size")!,
    );
    expect(tablet.names).toEqual([
      "--fs-h-t",
      "--fs-h-d",
      "--fs-t",
      "--fs-d",
    ]);

    const mobile = varChain(
      declarations(hoverRule(MOBILE_MEDIA)).get("line-height")!,
    );
    expect(mobile.names).toEqual([
      "--lh-h-m",
      "--lh-h-t",
      "--lh-h-d",
      "--lh-m",
      "--lh-t",
      "--lh-d",
    ]);
  });

  it("never redefines a base variable under the state", () => {
    for (const rule of rules.filter(isTypographyHoverRule)) {
      for (const property of declarations(rule).keys()) {
        expect(property.startsWith("--")).toBe(false);
      }
    }
  });

  it("resets the state variables locally so an ancestor cannot leak them", () => {
    const baseRule = rules.find(
      (rule) =>
        rule.media === null &&
        selectorsOf(rule).includes(".puck-typo") &&
        declarations(rule).has("--fs-d"),
    );
    if (!baseRule) throw new Error("No .puck-typo reset rule");

    const resets = declarations(baseRule);

    for (const property of TYPOGRAPHY_HOVER_PROPERTIES) {
      const prefix = TYPOGRAPHY_VAR_PREFIX[property];

      for (const suffix of ["d", "t", "m"]) {
        expect(resets.get(`${prefix}-h-${suffix}`), `${prefix}-h-${suffix}`).toBe(
          "initial",
        );
      }
    }

    expect(resets.get("--typo-transition-duration")).toBe("initial");
  });

  it("transitions only animatable Typography properties with a 0.2s default", () => {
    const baseRule = rules.find(
      (rule) =>
        rule.media === null &&
        selectorsOf(rule).includes(".puck-typo") &&
        declarations(rule).has("transition-property"),
    );
    if (!baseRule) throw new Error("No .puck-typo transition rule");

    const declarationsOfRule = declarations(baseRule);
    expect(
      declarationsOfRule
        .get("transition-property")
        ?.split(",")
        .map((property) => property.trim()),
    ).toEqual(ANIMATABLE_TYPOGRAPHY_PROPERTIES);
    expect(declarationsOfRule.get("transition-duration")).toBe(
      "var(--typo-transition-duration, 0.2s)",
    );
  });

  it("transitions both groups on a root that carries Decoration and Typography", () => {
    const combined = rules.find(
      (rule) =>
        rule.media === null &&
        selectorsOf(rule).includes(".puck-deco.puck-typo") &&
        declarations(rule).has("transition-property"),
    );
    if (!combined) throw new Error("No combined transition rule");

    const declarationsOfRule = declarations(combined);
    expect(
      declarationsOfRule
        .get("transition-property")
        ?.split(",")
        .map((property) => property.trim()),
    ).toEqual([
      ...ANIMATABLE_DECORATION_PROPERTIES,
      ...ANIMATABLE_TYPOGRAPHY_PROPERTIES,
    ]);
    expect(
      splitTopLevel(declarationsOfRule.get("transition-duration") ?? "").map(
        (duration) => duration.trim(),
      ),
    ).toEqual([
      ...ANIMATABLE_DECORATION_PROPERTIES.map(
        () => "var(--deco-transition-duration, 0.2s)",
      ),
      ...ANIMATABLE_TYPOGRAPHY_PROPERTIES.map(
        () => "var(--typo-transition-duration, 0.2s)",
      ),
    ]);
  });

  it("respects prefers-reduced-motion for both groups", () => {
    const reduced = rules.find(
      (rule) =>
        rule.media === "@media (prefers-reduced-motion: reduce)" &&
        selectorsOf(rule).includes(".puck-typo"),
    );
    if (!reduced) throw new Error("No reduced-motion .puck-typo rule");

    expect(declarations(reduced).get("transition")).toBe("none");
    expect(selectorsOf(reduced)).toContain(".puck-deco.puck-typo");
  });
});
