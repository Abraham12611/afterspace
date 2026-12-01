import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  DAY_MS, LETTER_MAX, MAX_SEAL_MS, MINUTE_MS, checkLetterText, checkOpenAt, describeOpens, envelopeLine, findFreeSlot,
  isSealed, openAtOfDate, quickOpenAt, recipientsLabel, type Rect,
} from "./letters";
import { IMAGE_MAX_BYTES, checkImage, fitWithin } from "./upload";

const NOW = Date.UTC(2026, 9, 14, 15, 30);

describe("checkLetterText", () => {
  it("accepts anything non-blank up to the cap and returns trimmed text", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: LETTER_MAX }), (s) => {
        const r = checkLetterText(s);
        if (r.ok) {
          expect(r.text).toBe(r.text.trim());
          expect(r.text.length).toBeLessThanOrEqual(LETTER_MAX);
        }
      }),
    );
  });
  it("rejects blank and too long", () => {
    expect(checkLetterText("   \n ")).toEqual({ ok: false, why: "empty" });
    expect(checkLetterText(5)).toEqual({ ok: false, why: "empty" });
    expect(checkLetterText("a".repeat(LETTER_MAX + 1))).toEqual({ ok: false, why: "long" });
    expect(checkLetterText("a".repeat(LETTER_MAX)).ok).toBe(true);
  });
});

describe("open-on picks", () => {
  it("every quick pick is in the future and within two weeks", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1.7e12, max: 1.9e12 }), fc.constantFrom("minute", "tomorrow", "week" as const), (now, pick) => {
        const at = quickOpenAt(pick, now);
        expect(at).toBeGreaterThan(now);
        expect(at - now).toBeLessThanOrEqual(8 * DAY_MS);
        expect(checkOpenAt(at, now).ok).toBe(true);
      }),
    );
  });
  it("'in 1 minute' is a real seal", () => {
    expect(isSealed(quickOpenAt("minute", NOW), NOW)).toBe(true);
  });
  it("picked dates: future ok, past/junk/impossible rejected", () => {
    expect(openAtOfDate("2026-10-20", NOW)).not.toBeNull();
    expect(openAtOfDate("2020-01-01", NOW)).toBeNull();
    expect(openAtOfDate("2026-02-31", NOW)).toBeNull();
    expect(openAtOfDate("nope", NOW)).toBeNull();
    expect(openAtOfDate("2030-01-01", NOW)).toBeNull();
  });
  it("checkOpenAt: no seal for now/past, far rejected, junk rejected", () => {
    expect(checkOpenAt(undefined, NOW)).toEqual({ ok: true, openAt: undefined });
    expect(checkOpenAt(NOW - 1000, NOW)).toEqual({ ok: true, openAt: undefined });
    expect(checkOpenAt(NOW + MAX_SEAL_MS + 1000, NOW)).toEqual({ ok: false, why: "far" });
    expect(checkOpenAt(NaN, NOW)).toEqual({ ok: false, why: "bad" });
    expect(checkOpenAt("x", NOW)).toEqual({ ok: false, why: "bad" });
  });
  it("whatever it is given, checkOpenAt returns a future time or none", () => {
    fc.assert(
      fc.property(fc.anything(), (x) => {
        const r = checkOpenAt(x, NOW);
        if (r.ok && r.openAt !== undefined) expect(r.openAt).toBeGreaterThan(NOW);
      }),
    );
  });
});

describe("describeOpens / labels", () => {
  it("reads naturally", () => {
    expect(describeOpens(NOW + MINUTE_MS, NOW)).toBe("opens in 1 minute");
    expect(describeOpens(NOW + 3 * 60 * MINUTE_MS, NOW)).toBe("opens in 3 hours");
    expect(describeOpens(NOW + 30 * 60 * MINUTE_MS, NOW)).toBe("opens tomorrow");
    expect(describeOpens(NOW + 7 * DAY_MS, NOW)).toBe("opens in 7 days");
    expect(describeOpens(NOW - 1, NOW)).toBe("ready to open");
    expect(describeOpens(undefined, NOW)).toBe("ready to open");
  });
  it("names the people", () => {
    expect(recipientsLabel(["Theo"], false)).toBe("theo");
    expect(recipientsLabel(["Theo", "Wren"], false)).toBe("theo and wren");
    expect(recipientsLabel(["a", "b", "c", "d", "e"], false)).toBe("a, b and 3 more");
    expect(recipientsLabel([], true)).toBe("everyone");
    expect(envelopeLine(["Theo"], false, NOW + 30 * 60 * MINUTE_MS, NOW)).toBe("to theo · opens tomorrow");
    expect(envelopeLine(["Theo"], false, undefined, NOW)).toBe("to theo");
  });
});

describe("findFreeSlot", () => {
  const rect = fc.record({ x: fc.integer({ min: 0, max: 1200 }), y: fc.integer({ min: 0, max: 800 }), w: fc.integer({ min: 40, max: 400 }), h: fc.integer({ min: 40, max: 300 }) });
  it("never overlaps an existing card when the board has room", () => {
    fc.assert(
      fc.property(fc.array(rect, { maxLength: 6 }), (taken: Rect[]) => {
        const size = { w: 250, h: 170 };
        const slot = findFreeSlot(taken, size);
        const clash = taken.some((r) => slot.x < r.x + r.w && slot.x + size.w > r.x && slot.y < r.y + r.h && slot.y + size.h > r.y);
        // a full board falls back to a nudge; with few cards there must be room
        expect(clash).toBe(false);
      }),
    );
  });
  it("is deterministic and always returns finite numbers", () => {
    const many: Rect[] = Array.from({ length: 80 }, (_, i) => ({ x: (i % 10) * 140, y: 80 + Math.floor(i / 10) * 120, w: 300, h: 300 }));
    const slot = findFreeSlot(many, { w: 250, h: 170 });
    expect(Number.isFinite(slot.x) && Number.isFinite(slot.y)).toBe(true);
    expect(findFreeSlot(many, { w: 250, h: 170 })).toEqual(slot);
  });
});

describe("upload rules", () => {
  it("allows jpg/png/webp up to 5 MB and nothing else", () => {
    fc.assert(
      fc.property(fc.string(), fc.integer({ min: 0, max: 2 * IMAGE_MAX_BYTES }), (type, size) => {
        const r = checkImage({ type, size });
        const typeOk = ["image/jpeg", "image/png", "image/webp"].includes(type);
        expect(r.ok).toBe(typeOk && size > 0 && size <= IMAGE_MAX_BYTES);
      }),
    );
  });
  it("fitWithin keeps aspect, caps the long edge, never upscales", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9000 }), fc.integer({ min: 1, max: 9000 }), (w, h) => {
        const r = fitWithin(w, h);
        expect(Math.max(r.w, r.h)).toBeLessThanOrEqual(1600);
        expect(r.w).toBeLessThanOrEqual(w);
        expect(r.h).toBeLessThanOrEqual(h);
        expect(r.w).toBeGreaterThanOrEqual(1);
        if (Math.max(w, h) <= 1600) expect(r).toEqual({ w, h });
        // each side is the exact scaled side, rounded to a whole pixel (at least 1)
        const k = Math.min(1, 1600 / Math.max(w, h));
        expect(Math.abs(r.w - Math.max(1, w * k))).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(Math.abs(r.h - Math.max(1, h * k))).toBeLessThanOrEqual(0.5 + 1e-9);
      }),
    );
  });
});
