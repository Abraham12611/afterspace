import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { MAX_RECEIPT_CENTS, formatCents, parseAmountToCents, parseReceiptJson, splitEvenly, splitLine } from "./receipt";

describe("splitEvenly", () => {
  it("shares sum exactly to the total and differ by at most one cent", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: MAX_RECEIPT_CENTS }), fc.integer({ min: 1, max: 40 }), (total, n) => {
        const shares = splitEvenly(total, n);
        expect(shares).toHaveLength(n);
        expect(shares.reduce((a, b) => a + b, 0)).toBe(total);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
        expect(shares.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
      }),
    );
  });
  it("is the even case when it divides", () => {
    expect(splitEvenly(8400, 4)).toEqual([2100, 2100, 2100, 2100]);
    expect(splitEvenly(100, 3)).toEqual([34, 33, 33]);
  });
  it("gives [] for bad input instead of throwing", () => {
    fc.assert(
      fc.property(fc.anything(), fc.anything(), (a, b) => {
        expect(() => splitEvenly(a as number, b as number)).not.toThrow();
      }),
    );
    expect(splitEvenly(100, 0)).toEqual([]);
    expect(splitEvenly(-5, 2)).toEqual([]);
    expect(splitEvenly(10.5, 2)).toEqual([]);
  });
});

describe("parseReceiptJson", () => {
  it("never throws, whatever it is given", () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        expect(() => parseReceiptJson(raw)).not.toThrow();
      }),
    );
    fc.assert(
      fc.property(fc.string(), (raw) => {
        expect(() => parseReceiptJson(raw)).not.toThrow();
      }),
    );
  });
  it("accepts the sample answer", () => {
    expect(parseReceiptJson('{"merchant":"Pizza Palace","total":84.0,"currency":"usd","date":"2026-10-12"}')).toEqual({
      merchant: "Pizza Palace",
      totalCents: 8400,
      currency: "USD",
      date: "2026-10-12",
    });
  });
  it("salvages JSON wrapped in prose or a code fence", () => {
    expect(parseReceiptJson('here you go:\n```json\n{"merchant":"x","total":"$12.50","currency":"EUR"}\n```')).toEqual({
      merchant: "x",
      totalCents: 1250,
      currency: "EUR",
    });
  });
  it("any valid object round-trips to validated fields", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: MAX_RECEIPT_CENTS }),
        fc.stringMatching(/^[A-Za-z]{3}$/),
        fc.string({ maxLength: 120 }),
        (cents, currency, merchant) => {
          const out = parseReceiptJson({ merchant, total: cents / 100, currency });
          expect(out).not.toBeNull();
          expect(out!.totalCents).toBe(cents);
          expect(out!.currency).toBe(currency.toUpperCase());
          expect(out!.merchant.length).toBeGreaterThan(0);
          expect(out!.merchant.length).toBeLessThanOrEqual(60);
        },
      ),
    );
  });
  it("rejects a missing, zero, negative, huge or non-numeric total", () => {
    for (const total of [undefined, 0, -3, "abc", null, NaN, Infinity, 1e9, "", {}]) {
      expect(parseReceiptJson({ merchant: "x", total, currency: "USD" })).toBeNull();
    }
  });
  it("rejects a currency that is not three letters", () => {
    for (const currency of [undefined, "", "US", "USDD", "U$D", "123", 5]) {
      expect(parseReceiptJson({ merchant: "x", total: 5, currency })).toBeNull();
    }
  });
  it("drops an impossible date but keeps the receipt", () => {
    expect(parseReceiptJson({ merchant: "x", total: 5, currency: "USD", date: "2026-02-31" })?.date).toBeUndefined();
    expect(parseReceiptJson({ merchant: "x", total: 5, currency: "USD", date: "yesterday" })?.date).toBeUndefined();
  });
  it("rejects non-objects", () => {
    for (const raw of [null, undefined, 5, [], "[1]", "no json", "{bad"]) expect(parseReceiptJson(raw)).toBeNull();
  });
});

describe("parseAmountToCents", () => {
  it("reads common money formats", () => {
    expect(parseAmountToCents("$84.00")).toBe(8400);
    expect(parseAmountToCents("84")).toBe(8400);
    expect(parseAmountToCents("1,234.50")).toBe(123450);
    expect(parseAmountToCents("84,00")).toBe(8400);
    expect(parseAmountToCents("1.234,50")).toBe(123450);
    expect(parseAmountToCents(0.1 + 0.2)).toBe(30);
    expect(parseAmountToCents("-4")).toBeNull();
  });
  it("formats and parses back", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: MAX_RECEIPT_CENTS }), (cents) => {
        expect(parseAmountToCents(formatCents(cents))).toBe(cents);
      }),
    );
  });
});

describe("splitLine", () => {
  it("reads like the card line", () => {
    expect(splitLine({ merchant: "Pizza Palace", totalCents: 8400, currency: "USD" }, [2100, 2100, 2100, 2100])).toBe(
      "$84.00 at pizza palace · $21.00 each",
    );
  });
});
