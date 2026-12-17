import type { PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { LinkProps } from "../fields/link/types";
import type { ButtonContentProps, ButtonVariant } from "../blocks/Button/types";
import type { PuckStyles } from "../utils/style-tree";

import { ButtonBlock } from "../blocks/Button";
import { renderButtonBlock } from "../blocks/Button/render";
import { ButtonBlockUi } from "../blocks/Button/ui/button";
import {
  HOVER_STATE,
  getDecorationStateVars,
} from "../utils/get-style-vars";

import { declarations, readPuckBaseRules } from "./helpers/css-rules";

/**
 * A Button's default Hover is supplied by its Variant's Style variables
 * (`--bgc-h-d`) through the shared state pipeline. Authored Hover overrides are
 * inline Style variables (`--bgc-h-d`) and therefore win over the variant class;
 * the generic decoration hover rule consumes both.
 */

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const LINK: LinkProps = {
  type: "external",
  url: "https://example.com/",
  label: "Example",
};

/** The block root is the anchor (or the plain-text span), so its tag is the contract. */
function rootTag(html: string) {
  return html.slice(0, html.indexOf(">") + 1);
}

function renderRoot(
  button: ButtonContentProps,
  styles?: PuckStyles,
) {
  return rootTag(
    renderToStaticMarkup(
      renderButtonBlock({
        id: "button",
        button,
        styles,
        puck: PUCK,
      }),
    ),
  );
}

function renderUi(button?: ButtonContentProps) {
  return rootTag(
    renderToStaticMarkup(<ButtonBlockUi button={button} styleVars={{}} />),
  );
}

const rules = readPuckBaseRules();

function variantRule(variant: ButtonVariant) {
  const selector = `.puck-button-${variant}`;
  const rule = rules.find(
    (candidate) =>
      candidate.media === null &&
      candidate.selector.split(",").map((part) => part.trim()).includes(selector),
  );

  if (!rule) {
    throw new Error(`${selector} has no rule in puck-base.css`);
  }

  return rule;
}

describe("Button variant hover defaults", () => {
  it.each(["outline", "ghost"] as const)(
    "dictates the %s hover in the variant's class",
    (variant) => {
      const rule = variantRule(variant);

      expect(declarations(rule).get("--bgc-d")).toBe("transparent");
      expect(declarations(rule).get("--bgc-h-d")).toBe("var(--accent)");
      expect(renderRoot({ variant, link: LINK })).not.toContain("--bgc-h-");
    },
  );

  it.each(["primary", "secondary"] as const)(
    "derives the %s hover from its base background in the variant's class",
    (variant) => {
      const declarationsOfVariant = declarations(variantRule(variant));

      expect(declarationsOfVariant.get("--bgc-h-d")).toBe(
        "color-mix(in srgb, var(--bgc-d) 85%, var(--foreground))",
      );
      expect(renderRoot({ variant, link: LINK })).not.toContain("--bgc-h-");
    },
  );

  it("keeps the variant's dictated hover when the author paints a base background", () => {
    const root = renderRoot(
      { variant: "ghost", link: LINK },
      { base: { decoration: { desktop: { backgroundColor: "#ff0000" } } } },
    );

    expect(root).toContain("--bgc-d:#ff0000");
    expect(root).toContain("puck-button-ghost");
    expect(root).not.toContain("--bgc-h-");
  });

  it("falls back to the default variant's class for a stored unknown variant", () => {
    const root = renderRoot({
      variant: "invented" as ButtonVariant,
      link: LINK,
    });

    expect(root).toContain("puck-button-primary");
    expect(root).not.toContain("--bgc-h-");
  });
});

describe("Button authored hover override", () => {
  it("emits the authored hover Style variables inline above the variant class", () => {
    const root = renderRoot(
      { variant: "outline", link: LINK },
      {
        base: { decoration: { desktop: { backgroundColor: "#111111" } } },
        states: {
          hover: {
            decoration: {
              values: {
                desktop: { backgroundColor: "#00ff00" },
                tablet: { borderColor: "#ff0000" },
              },
              transitionDuration: 0.4,
            },
          },
        },
      },
    );

    expect(root).toContain("puck-button-outline");
    expect(root).toContain("--bgc-d:#111111");
    expect(root).toContain("--bgc-h-d:#00ff00");
    expect(root).toContain("--bc-h-t:#ff0000");
    expect(root).toContain("--deco-transition-duration:0.4s");
  });

  it("stores sparse state overrides and does not emit unset hover variables", () => {
    const root = renderRoot(
      { variant: "primary", link: LINK },
      {
        states: {
          hover: {
            decoration: {
              values: { desktop: { opacity: "0.5" } },
            },
          },
        },
      },
    );

    expect(root).toContain("--op-h-d:0.5");
    expect(root).not.toContain("--bgc-h-");
  });

  it("appends the state as an infix before the breakpoint", () => {
    expect(
      getDecorationStateVars(
        { desktop: { backgroundColor: "var(--accent)" } },
        HOVER_STATE,
      ),
    ).toEqual({ "--bgc-h-d": "var(--accent)" });
  });
});

describe("Button hover target", () => {
  it("marks the anchor that carries the root", () => {
    const root = renderUi({ link: LINK });

    expect(root.startsWith("<a ")).toBe(true);
    expect(root).toContain("puck-button");
  });

  it("marks the text fallback too, so the canvas can preview the state", () => {
    const root = renderUi({ link: { label: "Removed page" } as LinkProps });

    expect(root.startsWith("<span ")).toBe(true);
    expect(root).toContain("puck-button");
  });
});

describe("Button state surface", () => {
  it("keeps the content field before the shared styles field", () => {
    const keys = Object.keys(ButtonBlock.fields ?? {});

    expect(keys).toContain("button");
    expect(keys).toContain("styles");
    expect(keys.indexOf("button")).toBeLessThan(keys.indexOf("styles"));
  });
});
