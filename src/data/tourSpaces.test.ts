import { describe, expect, it } from "vitest";
import { SPACES, SPACES_BY_ID, SPACE_CURSORS } from "./spaces";
import { TOUR_EXTRAS, TOUR_SPACES } from "./tourSpaces";
import { footprint } from "../lib/deck/catalog";
import { isSkinId } from "../lib/skins";
import { isSongUrl } from "../lib/song";
import { getGlobalThread, getThreadsForSpace } from "./chat";

const SLUGS = TOUR_SPACES.map((s) => s.id);

describe("tour spaces", () => {
  it("lists the three new spaces after the coven, in the tab order", () => {
    expect(SPACES.map((s) => s.id)).toEqual(["coven", "flat-4b", "across-the-water", "night-shift"]);
    for (const slug of SLUGS) expect(SPACES_BY_ID[slug]?.members.length).toBeGreaterThanOrEqual(3);
  });

  it("gives each space unique card ids, and standings that point at a check-in in the same space", () => {
    for (const slug of SLUGS) {
      const widgets = SPACES_BY_ID[slug].widgets;
      const ids = widgets.map((w) => w.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const w of widgets.filter((x) => x.type === "standings")) {
        expect(widgets.find((x) => x.id === w.data.source)?.type).toBe("checkIn");
      }
    }
  });

  it("keeps cards from overlapping on the desktop canvas, inside it", () => {
    for (const slug of SLUGS) {
      const boxes = SPACES_BY_ID[slug].widgets.map((w) => ({ id: w.id, x: w.x, y: w.y, ...footprint(w) }));
      for (const [i, a] of boxes.entries()) {
        expect(a.x + a.w, `${slug}/${a.id} right edge`).toBeLessThanOrEqual(1640);
        expect(a.y + a.h, `${slug}/${a.id} bottom edge`).toBeLessThanOrEqual(1080);
        for (const b of boxes.slice(i + 1)) {
          const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart, `${slug}: ${a.id} overlaps ${b.id}`).toBe(true);
        }
      }
    }
  });

  it("uses a real skin, one of our bundled songs, and members that exist, for every extra", () => {
    for (const slug of SLUGS) {
      const extras = TOUR_EXTRAS[slug];
      const names = SPACES_BY_ID[slug].members.map((m) => m.name);
      expect(isSkinId(extras.skin)).toBe(true);
      expect(isSongUrl(extras.song.url)).toBe(true);
      expect(extras.song.url.startsWith("/music/")).toBe(true);
      for (const name of [...Object.keys(extras.away), ...extras.offline, ...(extras.idle ? [extras.idle] : [])]) expect(names).toContain(name);
      for (const m of extras.paint?.marks ?? []) expect(names).toContain(m.by);
      if (extras.letter) expect(names).toContain(extras.letter.from);
    }
  });

  it("has a cursor pair and its own chat lines per space, from people in the space", () => {
    for (const slug of SLUGS) {
      const names = SPACES_BY_ID[slug].members.map((m) => m.name);
      for (const c of SPACE_CURSORS[slug]) expect(names).toContain(c.name);
      const threads = [getGlobalThread(slug), ...Object.values(getThreadsForSpace(slug))];
      const ids = new Set(SPACES_BY_ID[slug].widgets.map((w) => w.id));
      for (const t of threads) {
        if (t.widgetId !== "global") expect(ids.has(t.widgetId)).toBe(true);
        for (const m of t.messages) expect(names).toContain(m.from);
      }
    }
  });
});
