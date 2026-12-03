import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { welcomeWanted } from "./welcome";

const base = { notice: null, recording: false, tour: true, stored: null };

describe("welcomeWanted", () => {
  it("shows on a first visit to a tour page", () => expect(welcomeWanted(base)).toBe(true));
  it("stays quiet once seen", () => expect(welcomeWanted({ ...base, stored: "seen" })).toBe(false));
  it("?notice=1 forces it, ?notice=0 hides it", () => {
    expect(welcomeWanted({ ...base, stored: "seen", notice: "1" })).toBe(true);
    expect(welcomeWanted({ ...base, notice: "0" })).toBe(false);
  });
  it("never on a recording or a made space, whatever else is set", () => {
    fc.assert(
      fc.property(fc.constantFrom(null, "0", "1", "x"), fc.constantFrom(null, "seen"), fc.boolean(), (notice, stored, recording) => {
        expect(welcomeWanted({ notice, stored, recording: true, tour: true })).toBe(false);
        expect(welcomeWanted({ notice, stored, recording, tour: false })).toBe(false);
      }),
    );
  });
  it("a forced notice does not repeat after the first call", () => {
    expect(welcomeWanted({ ...base, stored: "seen", notice: "1", allowForce: false })).toBe(false);
  });
});