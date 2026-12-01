import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { SKINS, SKIN_IDS, isSkinId, skinOf } from "./skins";

describe("skins", () => {
  it("has four presets with unique ids", () => {
    expect(SKINS).toHaveLength(4);
    expect(new Set(SKIN_IDS).size).toBe(4);
  });
  it("the moth skin uses the spec colour", () => {
    expect(skinOf("moth")?.accent).toBe("#9c7bff");
  });
  it("property: only preset ids are skin ids", () => {
    fc.assert(fc.property(fc.string(), (s) => { expect(isSkinId(s)).toBe(SKIN_IDS.includes(s)); }));
    expect(skinOf("nope")).toBeNull();
    expect(skinOf(undefined)).toBeNull();
  });
});
