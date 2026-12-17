import { describe, expect, it } from "vitest";

import {
  ANIMATION_HOVER_CLASS,
  ANIMATION_PRESETS,
  getAnimationClassName,
  parseAnimationValue,
} from "../utils/animation";

const EXPECTED_PRESETS = [
  ["bounce", "Bounce"],
  ["pulse", "Pulse"],
  ["float", "Float"],
  ["spin", "Spin"],
  ["shake", "Shake"],
  ["wobble", "Wobble"],
  ["swing", "Swing"],
  ["heartbeat", "Heartbeat"],
] as const;

describe("the animation preset registry", () => {
  it("is a closed list of the eight named presets", () => {
    expect(ANIMATION_PRESETS.map(({ id, label }) => [id, label])).toEqual(
      EXPECTED_PRESETS,
    );
  });

  it("maps every preset id to its prefixed class", () => {
    for (const [id] of EXPECTED_PRESETS) {
      expect(
        ANIMATION_PRESETS.find((preset) => preset.id === id)?.className,
      ).toBe(`puck-anim-${id}`);
      expect(getAnimationClassName({ preset: id })).toBe(`puck-anim-${id}`);
    }
  });
});

describe("getAnimationClassName", () => {
  it("returns the base class only for a preset without a trigger", () => {
    expect(getAnimationClassName({ preset: "bounce" })).toBe(
      "puck-anim-bounce",
    );
  });

  it("appends the hover class only for the sparse hover trigger", () => {
    expect(
      getAnimationClassName({ preset: "bounce", trigger: "hover" }),
    ).toBe(`puck-anim-bounce ${ANIMATION_HOVER_CLASS}`);
  });

  it("returns no class for absent, unknown or malformed values", () => {
    const malformed: unknown[] = [
      undefined,
      null,
      "",
      "bounce",
      42,
      true,
      [],
      {},
      { preset: undefined },
      { preset: "" },
      { preset: "none" },
      { preset: "BOUNCE" },
      { preset: "bounce", trigger: "always" },
      { preset: "bounce", trigger: "click" },
      { preset: "bounce", trigger: null },
      { preset: "bounce", trigger: 1 },
      { preset: 1 },
      { className: "puck-anim-bounce" },
    ];

    for (const value of malformed) {
      expect(() => getAnimationClassName(value)).not.toThrow();
      expect(getAnimationClassName(value), JSON.stringify(value)).toBe("");
    }
  });

  it("validates stored values through parseAnimationValue", () => {
    expect(parseAnimationValue({ preset: "pulse" })).toEqual({
      preset: "pulse",
    });
    expect(parseAnimationValue({ preset: "pulse", trigger: "hover" })).toEqual({
      preset: "pulse",
      trigger: "hover",
    });
    expect(parseAnimationValue({ preset: "pulse", trigger: "always" })).toBeNull();
    expect(parseAnimationValue({ preset: "pulse", trigger: "later" })).toBeNull();
    expect(parseAnimationValue("pulse")).toBeNull();
  });
});
