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

function baseRule(selector: string) {
  return rules.find((rule) => rule.selector === selector && rule.media === null);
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

      const animation = declarations(rule as Rule).get("animation");
      expect(animation).toBeDefined();

      const tokens = animation!.split(/\s+/);
      expect(tokens).toContain(className);
      expect(tokens).toContain(EXPECTED_TIMING[id].duration);
      expect(tokens).toContain("infinite");
      if (EXPECTED_TIMING[id].easing) {
        expect(tokens).toContain(EXPECTED_TIMING[id].easing);
      }
    },
  );

  it("disables every preset under prefers-reduced-motion without hiding it", () => {
    const reduced = reducedMotionRules();

    for (const preset of ANIMATION_PRESETS) {
      const rule = reduced.find((candidate) =>
        candidate.selector
          .split(",")
          .map((selector) => selector.trim())
          .includes(`.${preset.className}`),
      );

      expect(rule, `no reduced-motion rule for ${preset.className}`).toBeDefined();
      expect(declarations(rule as Rule).get("animation")).toBe("none");
      expect(declarations(rule as Rule).get("display")).toBeUndefined();
      expect(declarations(rule as Rule).get("visibility")).toBeUndefined();
    }

    // Existing hover transitions stay disabled by the same media query.
    expect(
      reduced.some((rule) =>
        rule.selector.includes(".puck-deco") &&
        declarations(rule).get("transition") === "none",
      ),
    ).toBe(true);
  });
});
