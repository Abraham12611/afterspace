/**
 * F3 profile song: pure helpers for the y2k player. No React, no Convex, no clock.
 * A song is a bundled track under /music/ or an https link to an audio file.
 */

export type Track = { url: string; title: string };

/** Original chiptune loops made by scripts/make-chiptune.mjs (see public/music/LICENSE.md). */
export const BUNDLED_TRACKS: readonly Track[] = [
  { url: "/music/moth-hour.wav", title: "moth hour" },
  { url: "/music/slow-candle.wav", title: "slow candle" },
  { url: "/music/crypt-arcade.wav", title: "crypt arcade" },
];

export const MAX_URL = 300;
export const MAX_TITLE = 40;

/** A usable song url: a bundled /music/ file, or https. Anything else (javascript:, data:, http:) is refused. */
export function isSongUrl(url: string): boolean {
  if (url.length === 0 || url.length > MAX_URL) return false;
  if (/^\/music\/[a-z0-9._-]+$/i.test(url)) return true;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.length > 0;
  } catch {
    return false;
  }
}

export function cleanTitle(title: string): string {
  return title.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE);
}

/** The title to show: the given one, else the bundled name, else the file name. */
export function titleFor(url: string, title?: string): string {
  const given = cleanTitle(title ?? "");
  if (given) return given;
  const bundled = BUNDLED_TRACKS.find((t) => t.url === url);
  if (bundled) return bundled.title;
  const file = url.split("?")[0].split("/").pop() ?? "";
  return cleanTitle(decodeURIComponent(file).replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_]+/g, " ")) || "profile song";
}

/** m:ss, never negative or NaN. */
export function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 0..1 scrubber position. */
export function progressOf(current: number, duration: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(duration) || duration <= 0) return 0;
  return Math.min(1, Math.max(0, current / duration));
}
