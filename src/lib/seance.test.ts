import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  AWAY_AFTER_MS,
  MAX_DIFF_ITEMS,
  MAX_LINES,
  awayLabel,
  buildDiff,
  cannedLines,
  needsSeance,
  previousVisitAt,
  validateLines,
  type DiffEvent,
  type DiffKind,
} from "./seance";

const kinds: DiffKind[] = ["card", "vote", "reply", "rsvp", "split", "claim", "checkin", "letter", "spirit", "plan"];
const eventArb = fc.record({
  kind: fc.constantFrom(...kinds),
  at: fc.integer({ min: 0, max: 1_000_000 }),
  widgetId: fc.option(fc.constantFrom("w1", "w2", "w3", "w4"), { nil: undefined }),
  label: fc.option(fc.string({ maxLength: 80 }), { nil: undefined }),
  by: fc.option(fc.constantFrom("wren", "theo", "priya"), { nil: undefined }),
}) as fc.Arbitrary<DiffEvent>;

describe("buildDiff", () => {
  it("ignores events at or before since", () => {
    const d = buildDiff([{ kind: "vote", at: 10, widgetId: "a" }, { kind: "vote", at: 11, widgetId: "a" }], 10);
    expect(d).toHaveLength(1);
    expect(d[0].count).toBe(1);
  });

  it("groups by kind and card", () => {
    const d = buildDiff(
      [
        { kind: "vote", at: 5, widgetId: "a", by: "wren" },
        { kind: "vote", at: 6, widgetId: "a", by: "wren" },
        { kind: "vote", at: 7, widgetId: "b" },
      ],
      0,
    );
    expect(d.find((x) => x.widgetId === "a")).toMatchObject({ count: 2, by: ["wren"] });
  });

  it("property: capped, counts add up, nothing at or before since", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 80 }), fc.integer({ min: 0, max: 1_000_000 }), (events, since) => {
        const d = buildDiff(events, since);
        expect(d.length).toBeLessThanOrEqual(MAX_DIFF_ITEMS);
        for (const item of d) expect(item.last).toBeGreaterThan(since);
        const total = d.reduce((n, i) => n + i.count, 0);
        expect(total).toBeLessThanOrEqual(events.filter((e) => e.at > since).length);
      }),
    );
  });
});

describe("validateLines", () => {
  it("drops lines that cite nothing or an unknown card", () => {
    const out = validateLines(
      [{ text: "wren added a poll", widgetId: "w1" }, { text: "ghost card", widgetId: "nope" }, { text: "no id" }, 5, null],
      ["w1"],
    );
    expect(out).toEqual([{ text: "wren added a poll", widgetId: "w1" }]);
  });

  it("lowercases and strips raw ids", () => {
    const out = validateLines([{ text: "Theo voted (k17abcdefghijklmnopqrstuvwxyz1)", widgetId: "w1" }], ["w1"]);
    expect(out[0].text).toBe("theo voted");
  });

  it("property: at most 6 lines, each citing a real id, lowercase", () => {
    const ids = ["w1", "w2", "w3"];
    const lineArb = fc.record({ text: fc.string({ maxLength: 200 }), widgetId: fc.oneof(fc.constantFrom("w1", "w2", "w3", "zz"), fc.string()) });
    fc.assert(
      fc.property(fc.array(fc.oneof(lineArb, fc.anything()), { maxLength: 30 }), (lines) => {
        const out = validateLines(lines, ids);
        expect(out.length).toBeLessThanOrEqual(MAX_LINES);
        for (const l of out) {
          expect(ids).toContain(l.widgetId);
          expect(l.text).toBe(l.text.toLowerCase());
          expect(l.text.length).toBeGreaterThan(0);
        }
      }),
    );
  });

  it("returns nothing for non-arrays", () => {
    expect(validateLines("x", ["w1"])).toEqual([]);
  });
});

describe("cannedLines", () => {
  it("property: at most 6 lines, every one cites the item's card", () => {
    fc.assert(
      fc.property(fc.array(eventArb, { maxLength: 60 }), (events) => {
        const diff = buildDiff(events, 0);
        const out = cannedLines(diff);
        expect(out.length).toBeLessThanOrEqual(MAX_LINES);
        const ids = diff.map((d) => d.widgetId);
        for (const l of out) expect(ids).toContain(l.widgetId);
      }),
    );
  });

  it("words letters by count only", () => {
    const out = cannedLines([{ kind: "letter", widgetId: "w9", label: "secret words", count: 2, last: 1, by: [] }]);
    expect(out[0].text).toBe("2 sealed letters arrived");
  });
});

describe("visits", () => {
  const now = 10 * AWAY_AFTER_MS;
  it("previous visit: the old newest row before this return is counted", () => {
    expect(previousVisitAt([now - 2 * AWAY_AFTER_MS], now)).toBe(now - 2 * AWAY_AFTER_MS);
  });
  it("previous visit: second newest after this return is counted", () => {
    expect(previousVisitAt([now - 1000, now - 3 * AWAY_AFTER_MS], now)).toBe(now - 3 * AWAY_AFTER_MS);
  });
  it("no history, no previous visit", () => {
    expect(previousVisitAt([], now)).toBeNull();
    expect(previousVisitAt([now - 1000], now)).toBeNull();
  });
  it("offers once per return", () => {
    const previous = now - 2 * AWAY_AFTER_MS;
    expect(needsSeance({ previous, newest: now - 1000, now })).toBe(true);
    expect(needsSeance({ previous, newest: now - 1000, seenAt: now - 500, now })).toBe(false);
    expect(needsSeance({ previous: now - 1000, newest: now, now })).toBe(false);
    expect(needsSeance({ previous: null, newest: null, now })).toBe(false);
  });
  it("labels the gap", () => {
    expect(awayLabel(2 * AWAY_AFTER_MS)).toBe("2 days");
    expect(awayLabel(AWAY_AFTER_MS)).toBe("a day");
  });
});
