import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { COLLAPSE_AFTER, EXPAND_NEAR_TOP, onScroll, onToggle, type HeaderFold } from "./headerCollapse";

const fold = fc.record({ collapsed: fc.boolean(), auto: fc.boolean() });
const top = fc.integer({ min: 0, max: 20_000 });

describe("header fold", () => {
  it("folds when scrolling down past the threshold", () => {
    expect(onScroll({ collapsed: false, auto: false }, 70, 120)).toEqual({ collapsed: true, auto: true });
  });

  it("opens again near the top only when it folded itself", () => {
    expect(onScroll({ collapsed: true, auto: true }, 200, 0)).toEqual({ collapsed: false, auto: false });
    expect(onScroll({ collapsed: true, auto: false }, 200, 0)).toEqual({ collapsed: true, auto: false });
  });

  it("never folds while within the first COLLAPSE_AFTER px", () => {
    fc.assert(fc.property(fold, top, top, (s, a, b) => {
      if (s.collapsed || b > COLLAPSE_AFTER) return;
      expect(onScroll(s, a, b).collapsed).toBe(false);
    }));
  });

  it("never opens a header the person folded by hand", () => {
    fc.assert(fc.property(top, top, (a, b) => {
      expect(onScroll({ collapsed: true, auto: false }, a, b).collapsed).toBe(true);
    }));
  });

  it("scrolling up away from the top never folds or opens it", () => {
    fc.assert(fc.property(fold, top, fc.integer({ min: 0, max: 5000 }), (s, b, up) => {
      const a = b + up;
      if (b < EXPAND_NEAR_TOP) return;
      expect(onScroll(s, a, b)).toEqual(s);
    }));
  });

  it("a tap always flips it and hands control to the person", () => {
    fc.assert(fc.property(fold, (s: HeaderFold) => {
      const t = onToggle(s);
      expect(t.collapsed).toBe(!s.collapsed);
      expect(t.auto).toBe(false);
    }));
  });
});
