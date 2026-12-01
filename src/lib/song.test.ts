import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { BUNDLED_TRACKS, MAX_TITLE, cleanTitle, formatTime, isSongUrl, progressOf, titleFor } from "./song";

describe("isSongUrl", () => {
  it("accepts bundled tracks and https links", () => {
    for (const t of BUNDLED_TRACKS) expect(isSongUrl(t.url)).toBe(true);
    expect(isSongUrl("https://example.com/a/b.mp3")).toBe(true);
  });
  it("refuses script, data, plain http, paths outside /music and junk", () => {
    for (const bad of ["", "javascript:alert(1)", "data:audio/wav;base64,AAAA", "http://example.com/a.mp3", "/etc/passwd", "/music/../x.wav", "nope"]) {
      expect(isSongUrl(bad)).toBe(false);
    }
  });
  it("property: only https or /music/ urls pass", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        if (isSongUrl(s)) expect(s.startsWith("https://") || s.startsWith("/music/")).toBe(true);
      }),
    );
  });
});

describe("titles and time", () => {
  it("names bundled tracks and falls back to the file name", () => {
    expect(titleFor("/music/moth-hour.wav")).toBe("moth hour");
    expect(titleFor("https://x.io/my_cool-song.mp3?x=1")).toBe("my cool song");
    expect(titleFor("https://x.io/", "  hi   there ")).toBe("hi there");
  });
  it("property: clean titles are short and trimmed", () => {
    fc.assert(fc.property(fc.string(), (s) => { const t = cleanTitle(s); expect(t.length).toBeLessThanOrEqual(MAX_TITLE); expect(t).toBe(t.trim()); }));
  });
  it("formats m:ss", () => {
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(-3)).toBe("0:00");
  });
  it("property: progress stays within 0..1", () => {
    fc.assert(fc.property(fc.double({ noNaN: false }), fc.double({ noNaN: false }), (a, b) => { const p = progressOf(a, b); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }));
  });
});
