import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { demoEvents, bornAtOf, type DemoPetState } from "./demoPet";
import { health, stateOf } from "./familiar";

const STATES: DemoPetState[] = ["thriving", "okay", "hungry", "fading"];
const ids = (n: number) => Array.from({ length: n }, (_, i) => `seed:x:m${i}`);

describe("demoEvents", () => {
  it("scores in the band of the state asked for, whatever the clock and the cast size", () => {
    fc.assert(
      fc.property(fc.constantFrom(...STATES), fc.integer({ min: 1_000_000_000_000, max: 4_000_000_000_000 }), fc.integer({ min: 1, max: 12 }), (state, now, n) => {
        expect(stateOf(health(demoEvents(state, now, ids(n)), now))).toBe(state);
      }),
    );
  });

  it("never dates an event in the future", () => {
    fc.assert(
      fc.property(fc.constantFrom(...STATES), fc.integer({ min: 1_000_000_000_000, max: 4_000_000_000_000 }), (state, now) => {
        for (const e of demoEvents(state, now, ids(4))) expect(e.at).toBeLessThanOrEqual(now);
      }),
    );
  });

  it("is born at its hatch event", () => {
    const events = demoEvents("okay", 5_000_000, ids(3));
    expect(bornAtOf(events, 0)).toBe(events[0].at);
    expect(bornAtOf([], 7)).toBe(7);
  });
});
