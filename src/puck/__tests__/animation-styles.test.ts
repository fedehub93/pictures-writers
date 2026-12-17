import { describe, expect, it } from "vitest";

import { ANIMATION_PRESETS } from "../utils/animation";
import {
  declarations,
  readPuckBaseRules,
  type Rule,
} from "./helpers/css-rules";

const EXPECTED_TIMING: Record<string, { duration: string; easing?: string }> = {
  bounce: { duration: "1s" },
  pulse: { duration: "2s" },
  float: { duration: "3s", easing: "ease-in-out" },
  spin: { duration: "2s", easing: "linear" },
  shake: { duration: "0.8s" },
  wobble: { duration: "1s" },
  swing: { duration: "1s" },
  heartbeat: { duration: "1.5s" },
};

const rules = readPuckBaseRules();

const HOVER_ACTIVATION_SELECTORS = [
  ".puck-anim-hover:hover",
  ".puck-anim-hover:focus-visible",
  '.puck-anim-hover[data-puck-state="hover"]',
];

function selectorsOf(selector: string) {
  return selector
    .split(",")
    .map((candidate) => candidate.trim())
    .filter(Boolean);
}

function baseRule(selector: string) {
  return rules.find((rule) => rule.selector === selector && rule.media === null);
}

function hoverSuppressionRule() {
  return rules.find(
    (rule) => rule.selector.trim() === ".puck-anim-hover" && rule.media === null,
  );
}

function hoverActivationRule() {
  return rules.find(
    (rule) =>
      rule.media === null &&
      selectorsOf(rule.selector).includes(".puck-anim-hover:hover"),
  );
}

/** Resolve the rule's `animation` through the given variable owner, if any. */
function animationDeclaration(rule: Rule, variables: Rule = rule) {
  const raw = declarations(rule).get("animation")!;
  const variable = raw.match(/^var\((--[^)]+)\)$/)?.[1];

  return variable ? declarations(variables).get(variable)! : raw;
}

function reducedMotionRules() {
  return rules.filter((rule) =>
    rule.media?.includes("prefers-reduced-motion: reduce"),
  );
}

function keyframeRules() {
  return rules.filter((rule) => rule.selector.startsWith("@keyframes"));
}

describe("the animation preset stylesheet rules", () => {
  it("defines a prefixed keyframe for every preset and no unprefixed keyframe", () => {
    const names = keyframeRules().map((rule) =>
      rule.selector.replace(/^@keyframes\s+/, "").trim(),
    );

    for (const preset of ANIMATION_PRESETS) {
      expect(names, preset.id).toContain(preset.className);
    }

    expect(names.filter((name) => !name.startsWith("puck-"))).toEqual([]);
  });

  it.each(ANIMATION_PRESETS)(
    "$id class runs its infinite loop with the fixed timing",
    ({ id, className }) => {
      const rule = baseRule(`.${className}`);
      expect(rule, `missing .${className} rule`).toBeDefined();

      const animation = animationDeclaration(rule as Rule);
      expect(animation).toBeDefined();

      const tokens = animation.split(/\s+/);
      expect(tokens).toContain(className);
      expect(tokens).toContain(EXPECTED_TIMING[id].duration);
      expect(tokens).toContain("infinite");
      if (EXPECTED_TIMING[id].easing) {
        expect(tokens).toContain(EXPECTED_TIMING[id].easing);
      }
    },
  );

  it("suppresses a hover-triggered preset until hover, focus-visible or the preview marker", () => {
    const suppression = hoverSuppressionRule();
    expect(suppression, "missing .puck-anim-hover suppression rule").toBeDefined();
    expect(declarations(suppression as Rule).get("animation")).toBe("none");

    const presetRuleIndexes = ANIMATION_PRESETS.map((preset) =>
      rules.indexOf(baseRule(`.${preset.className}`) as Rule),
    );
    expect(rules.indexOf(suppression as Rule)).toBeGreaterThan(
      Math.max(...presetRuleIndexes),
    );

    const activation = hoverActivationRule();
    expect(activation, "missing .puck-anim-hover activation rule").toBeDefined();
    expect(selectorsOf((activation as Rule).selector)).toEqual(
      HOVER_ACTIVATION_SELECTORS,
    );
  });

  it("activates only the hover/publish/preview conditions on animation classes", () => {
    for (const rule of rules) {
      if (rule.media !== null || !rule.selector.includes("puck-anim-hover")) {
        continue;
      }

      for (const selector of selectorsOf(rule.selector)) {
        expect(
          selector === ".puck-anim-hover" ||
            HOVER_ACTIVATION_SELECTORS.includes(selector),
          selector,
        ).toBe(true);
      }
    }
  });

  it.each(ANIMATION_PRESETS)(
    "$id runs its own loop on hover, focus-visible and the preview marker",
    ({ id, className }) => {
      const base = baseRule(`.${className}`) as Rule;
      const activation = hoverActivationRule() as Rule;

      expect(declarations(activation).get("animation")).toBe(
        "var(--puck-anim-preset)",
      );
      expect(animationDeclaration(activation, base)).toBe(
        animationDeclaration(base),
      );
      expect(animationDeclaration(activation, base).split(/\s+/)).toContain(
        `puck-anim-${id}`,
      );
    },
  );

  it("disables every preset under prefers-reduced-motion without hiding it", () => {
    const reduced = reducedMotionRules();

    for (const preset of ANIMATION_PRESETS) {
      const rule = reduced.find((candidate) =>
        selectorsOf(candidate.selector).includes(`.${preset.className}`),
      );

      expect(rule, `no reduced-motion rule for ${preset.className}`).toBeDefined();
      expect(declarations(rule as Rule).get("animation")).toBe("none");
      expect(declarations(rule as Rule).get("display")).toBeUndefined();
      expect(declarations(rule as Rule).get("visibility")).toBeUndefined();
    }

    const reducedHover = reduced.find((rule) =>
      HOVER_ACTIVATION_SELECTORS.every((selector) =>
        selectorsOf(rule.selector).includes(selector),
      ),
    );
    expect(
      reducedHover,
      "hover-triggered animations must be disabled under reduced motion",
    ).toBeDefined();
    expect(declarations(reducedHover as Rule).get("animation")).toBe("none");

    // The reduced-motion hover rule must override the normal activation rule.
    const activation = hoverActivationRule() as Rule;
    expect(reduced.indexOf(reducedHover as Rule)).toBeGreaterThanOrEqual(0);
    expect(rules.indexOf(reducedHover as Rule)).toBeGreaterThan(
      rules.indexOf(activation),
    );

    // Existing hover transitions stay disabled by the same media query.
    expect(
      reduced.some((rule) =>
        rule.selector.includes(".puck-deco") &&
        declarations(rule).get("transition") === "none",
      ),
    ).toBe(true);
  });
});
