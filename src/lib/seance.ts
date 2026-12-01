/**
 * F8 seance: pure logic for "summon what you missed". No React, no Convex, no clock.
 * The server gathers events since the member's last visit (convex/seance.ts), `buildDiff`
 * folds them into a compact list, the model words up to 6 lines, and `validateLines`
 * keeps only lines that cite a card that really exists in the space.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** away this long before the candle is offered */
export const AWAY_AFTER_MS = DAY_MS;
export const MAX_LINES = 6;
export const MAX_DIFF_ITEMS = 12;
const MAX_LINE_CHARS = 120;

export type DiffKind = "card" | "vote" | "reply" | "rsvp" | "split" | "claim" | "checkin" | "letter" | "spirit" | "plan";

/** One thing that happened. `widgetId` is the card it happened on. Letters carry no text, ever. */
export type DiffEvent = { kind: DiffKind; at: number; widgetId?: string; label?: string; by?: string };

export type DiffItem = { kind: DiffKind; widgetId?: string; label: string; count: number; last: number; by: string[] };

export type SeanceLine = { text: string; widgetId: string };

/** The visit before the one that just opened the space. `visitsDesc` = visit times, newest first. */
export function previousVisitAt(visitsDesc: readonly number[], now: number): number | null {
  if (visitsDesc.length === 0) return null;
  // the newest row is old: this return has not been counted yet, so it is the previous visit
  if (now - visitsDesc[0] >= AWAY_AFTER_MS) return visitsDesc[0];
  return visitsDesc[1] ?? null;
}

/** Offer the candle when the member was away 24 h+ and has not already seen it for this return. */
export function needsSeance(args: { previous: number | null; newest: number | null; seenAt?: number; now: number }): boolean {
  if (args.previous === null || args.newest === null) return false;
  if (args.now - args.previous < AWAY_AFTER_MS) return false;
  return (args.seenAt ?? 0) < args.newest;
}

/** "2 days", "a day", "5 hours" for the sheet. */
export function awayLabel(ms: number): string {
  const hours = Math.max(1, Math.round(ms / (60 * 60 * 1000)));
  if (hours < 36) return hours >= 24 ? "a day" : `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(ms / DAY_MS);
  return `${days} days`;
}

/** Events after `since`, grouped by kind and card, busiest first, capped. */
export function buildDiff(events: readonly DiffEvent[], since: number): DiffItem[] {
  const groups = new Map<string, DiffItem>();
  for (const e of events) {
    if (!(e.at > since)) continue;
    const key = `${e.kind}:${e.widgetId ?? ""}`;
    const g = groups.get(key);
    if (g) {
      g.count += 1;
      g.last = Math.max(g.last, e.at);
      if (e.by && !g.by.includes(e.by)) g.by.push(e.by);
    } else {
      groups.set(key, { kind: e.kind, widgetId: e.widgetId, label: (e.label ?? "").slice(0, 60), count: 1, last: e.at, by: e.by ? [e.by] : [] });
    }
  }
  return [...groups.values()].sort((a, b) => b.last - a.last || a.kind.localeCompare(b.kind)).slice(0, MAX_DIFF_ITEMS);
}

function tidy(text: string): string {
  return text
    .replace(/\(?\b[a-z0-9]{24,}\b\)?/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .slice(0, MAX_LINE_CHARS)
    .trim();
}

/**
 * Keep model lines that are well formed and cite a card in `widgetIds`; drop the rest.
 * Output has at most MAX_LINES lines, each with a real widget id and a lowercase text.
 */
export function validateLines(lines: unknown, widgetIds: readonly string[]): SeanceLine[] {
  if (!Array.isArray(lines)) return [];
  const known = new Set(widgetIds);
  const out: SeanceLine[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    if (out.length >= MAX_LINES) break;
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (typeof row.text !== "string" || typeof row.widgetId !== "string") continue;
    if (!known.has(row.widgetId)) continue;
    const text = tidy(row.text);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text, widgetId: row.widgetId });
  }
  return out;
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** Template lines from the counts, for no key, no budget, or a model that said nothing usable. */
export function cannedLines(diff: readonly DiffItem[]): SeanceLine[] {
  const out: SeanceLine[] = [];
  for (const d of diff) {
    if (out.length >= MAX_LINES) break;
    if (!d.widgetId) continue;
    const what = d.label ? d.label.toLowerCase() : "a card";
    const who = d.by.length > 0 ? `${d.by[0].toLowerCase()} ` : "";
    let text: string;
    switch (d.kind) {
      case "card":
        text = `${who}added ${what}`;
        break;
      case "vote":
        text = `${d.count} ${plural(d.count, "vote", "votes")} came in on ${what}`;
        break;
      case "reply":
        text = `${d.count} ${plural(d.count, "reply", "replies")} on ${what}`;
        break;
      case "rsvp":
        text = `${d.count} ${plural(d.count, "answer", "answers")} on ${what}`;
        break;
      case "split":
        text = `${what} changed, ${d.count} ${plural(d.count, "update", "updates")}`;
        break;
      case "claim":
        text = `${d.count} ${plural(d.count, "thing", "things")} got claimed on ${what}`;
        break;
      case "checkin":
        text = `${d.count} ${plural(d.count, "check-in", "check-ins")} on ${what}`;
        break;
      case "letter":
        text = `${d.count} sealed ${plural(d.count, "letter", "letters")} arrived`;
        break;
      case "spirit":
        text = `the spirit board settled on ${what}`;
        break;
      case "plan":
        text = `${what} faded away`;
        break;
    }
    const clean = tidy(text);
    if (clean) out.push({ text: clean, widgetId: d.widgetId });
  }
  return out;
}
