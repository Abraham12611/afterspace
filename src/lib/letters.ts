/**
 * Sealed letters (F6), pure: no React, no Convex, no network, and no clock
 * (callers pass `now`). Used by convex/letters.ts and the composer, so the
 * screen and the server agree on every rule.
 */

export const LETTER_MAX = 2000;
export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
/** A letter may be sealed for at most a year. */
export const MAX_SEAL_MS = 366 * DAY_MS;
/** A "now" this close is not a seal at all. */
export const SEAL_SLACK_MS = 5_000;

export type LetterCheck = { ok: true; text: string } | { ok: false; why: "empty" | "long" };

/** Trim, drop control characters (keep newlines and tabs), reject empty or over 2,000 characters. */
export function checkLetterText(input: unknown): LetterCheck {
  if (typeof input !== "string") return { ok: false, why: "empty" };
  // eslint-disable-next-line no-control-regex
  const text = input.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  if (!text) return { ok: false, why: "empty" };
  if (text.length > LETTER_MAX) return { ok: false, why: "long" };
  return { ok: true, text };
}

export type QuickPick = "minute" | "tomorrow" | "week";

/** The composer's quick picks. "tomorrow" and "in a week" open at 9:00 local time. */
export function quickOpenAt(pick: QuickPick, now: number): number {
  if (pick === "minute") return now + MINUTE_MS;
  const d = new Date(now);
  d.setDate(d.getDate() + (pick === "tomorrow" ? 1 : 7));
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}

/** "YYYY-MM-DD" from a date input -> 9:00 that day, local time. Null for junk, a past day, or beyond a year. */
export function openAtOfDate(value: string, now: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d, 9, 0, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  const at = date.getTime();
  return at > now && at - now <= MAX_SEAL_MS ? at : null;
}

/** Is this a real seal? A time in the near past or within slack means "open now". */
export function isSealed(openAt: number | undefined, now: number): boolean {
  return openAt !== undefined && openAt > now + SEAL_SLACK_MS;
}

export type SealCheck = { ok: true; openAt: number | undefined } | { ok: false; why: "far" | "bad" };

/** The server's rule for an "open on" time: none, soon (no seal), or a real seal up to a year out. */
export function checkOpenAt(openAt: unknown, now: number): SealCheck {
  if (openAt === undefined || openAt === null) return { ok: true, openAt: undefined };
  if (typeof openAt !== "number" || !Number.isFinite(openAt)) return { ok: false, why: "bad" };
  if (!isSealed(openAt, now)) return { ok: true, openAt: undefined };
  if (openAt - now > MAX_SEAL_MS) return { ok: false, why: "far" };
  return { ok: true, openAt: Math.round(openAt) };
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

/** "opens in 1 minute", "opens in 3 hours", "opens tomorrow", "opens in 6 days", or "ready to open". */
export function describeOpens(openAt: number | undefined, now: number): string {
  if (openAt === undefined || openAt <= now) return "ready to open";
  const diff = openAt - now;
  if (diff < HOUR_MS) return `opens in ${plural(Math.max(1, Math.round(diff / MINUTE_MS)), "minute")}`;
  if (diff < DAY_MS) return `opens in ${plural(Math.round(diff / HOUR_MS), "hour")}`;
  if (diff < 2 * DAY_MS) return "opens tomorrow";
  return `opens in ${plural(Math.round(diff / DAY_MS), "day")}`;
}

/** "theo", "theo and wren", "theo, wren and 2 more", or "everyone". */
export function recipientsLabel(names: string[], all: boolean): string {
  if (all) return "everyone";
  const n = names.map((x) => x.toLowerCase());
  if (n.length === 0) return "nobody";
  if (n.length === 1) return n[0];
  if (n.length === 2) return `${n[0]} and ${n[1]}`;
  if (n.length === 3) return `${n[0]}, ${n[1]} and ${n[2]}`;
  return `${n[0]}, ${n[1]} and ${n.length - 2} more`;
}

/** The line on the envelope: "to theo · opens tomorrow". */
export function envelopeLine(names: string[], all: boolean, openAt: number | undefined, now: number): string {
  const to = `to ${recipientsLabel(names, all)}`;
  return openAt !== undefined && openAt > now ? `${to} · ${describeOpens(openAt, now)}` : to;
}

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * A free spot for a new card: the first grid cell (scanning rows) where the
 * card overlaps nothing, inside `bounds`. When the board is full, a cascading
 * nudge so cards never stack exactly.
 */
export function findFreeSlot(taken: Rect[], size: { w: number; h: number }, bounds = { w: 1400, h: 1000 }, step = 40): { x: number; y: number } {
  const gutter = 24;
  for (let y = 80; y + size.h <= bounds.h - gutter; y += step) {
    for (let x = gutter; x + size.w <= bounds.w - gutter; x += step) {
      const clash = taken.some((r) => x < r.x + r.w + 8 && x + size.w + 8 > r.x && y < r.y + r.h + 8 && y + size.h + 8 > r.y);
      if (!clash) return { x, y };
    }
  }
  const k = taken.length % 8;
  return { x: gutter + k * 24, y: 80 + k * 24 };
}
