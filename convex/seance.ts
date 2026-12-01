import { v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { seatOf } from "./seat";
import { completeJsonWithUsage } from "./openrouter";
import {
  DAY_MS,
  buildDiff,
  cannedLines,
  previousVisitAt,
  validateLines,
  type DiffEvent,
  type DiffItem,
  type SeanceLine,
} from "../src/lib/seance";

/**
 * F8 seance: "summon what you missed" (docs/plan/01-product/features-new.md).
 * `status` says whether this member came back after 24 h+. `summon` builds a compact diff
 * since their previous visit, asks the "recap" job for up to 6 short lines each citing a card,
 * and keeps only lines that cite a card in this space (src/lib/seance.ts). Letters are
 * counted, never read. Without a key, over budget, or on a bad answer, template lines
 * from the diff counts are returned instead.
 */

const MAX_BACK_MS = 14 * DAY_MS;
const TAKE = 200;

const lineValidator = v.object({ text: v.string(), widgetId: v.string() });
const summonResult = v.object({
  since: v.number(),
  lines: v.array(lineValidator),
  note: v.union(v.string(), v.null()),
  source: v.union(v.literal("model"), v.literal("canned")),
});
type SummonResult = { since: number; lines: SeanceLine[]; note: string | null; source: "model" | "canned" };

export const status = query({
  args: { spaceId: v.id("spaces") },
  returns: v.object({ visits: v.array(v.number()), seenAt: v.union(v.number(), v.null()) }),
  handler: async (ctx, { spaceId }) => {
    const seat = await seatOf(ctx, spaceId);
    const none = { visits: [] as number[], seenAt: null };
    if (!seat) return none;
    const member = await memberOf(ctx, spaceId, seat.userId);
    if (!member) return none;
    const rows = await ctx.db
      .query("visits")
      .withIndex("by_space_member", (q) => q.eq("spaceId", spaceId).eq("memberId", member._id))
      .order("desc")
      .take(2);
    // the clock stays out of queries: the client decides with previousVisitAt() + needsSeance()
    return { visits: rows.map((r) => r.at), seenAt: member.seanceSeenAt ?? null };
  },
});

/** The member saw (or closed) the candle for this return. */
export const dismiss = mutation({
  args: { spaceId: v.id("spaces") },
  returns: v.null(),
  handler: async (ctx, { spaceId }) => {
    const seat = await seatOf(ctx, spaceId);
    if (!seat) return null;
    const member = await memberOf(ctx, spaceId, seat.userId);
    if (member) await ctx.db.patch(member._id, { seanceSeenAt: Date.now() });
    return null;
  },
});

async function memberOf(ctx: QueryCtx, spaceId: Id<"spaces">, userId: string) {
  return await ctx.db
    .query("members")
    .withIndex("by_space_user", (q) => q.eq("spaceId", spaceId).eq("userId", userId))
    .first();
}

function labelOf(type: string, data: unknown): string {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const pick = [d.title, d.question, d.event, d.name].find((x) => typeof x === "string" && x.trim());
  return String(pick ?? type).replace(/\s+/g, " ").trim().slice(0, 60);
}

const KIND_TYPE: Record<string, string> = { rsvp: "rsvp", split: "expenseSplit", claim: "potluck", checkin: "checkIn" };

const gathered = v.object({
  since: v.number(),
  widgets: v.array(v.object({ id: v.string(), type: v.string(), label: v.string() })),
  events: v.array(
    v.object({
      kind: v.string(),
      at: v.number(),
      widgetId: v.optional(v.string()),
      label: v.optional(v.string()),
      by: v.optional(v.string()),
    }),
  ),
  note: v.union(v.string(), v.null()),
});
type Gathered = { since: number; widgets: { id: string; type: string; label: string }[]; events: DiffEvent[]; note: string | null };

/** Everything that happened in the space since the member's previous visit, as plain events. */
export const gather = internalQuery({
  args: { spaceId: v.id("spaces"), userId: v.string(), now: v.number() },
  returns: gathered,
  handler: async (ctx, { spaceId, userId, now }): Promise<Gathered> => {
    const member = await memberOf(ctx, spaceId, userId);
    const visits = member
      ? await ctx.db
          .query("visits")
          .withIndex("by_space_member", (q) => q.eq("spaceId", spaceId).eq("memberId", member._id))
          .order("desc")
          .take(3)
      : [];
    const previous = previousVisitAt(visits.map((r) => r.at), now);
    const since = Math.max(previous ?? now - DAY_MS, now - MAX_BACK_MS);

    const rows = await ctx.db.query("widgets").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).take(300);
    const widgets = rows.map((w) => ({ id: w._id as string, type: w.type, label: labelOf(w.type, w.data) }));
    const events: DiffEvent[] = [];

    const names = new Map<string, string>();
    for (const m of await ctx.db.query("members").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).take(60)) names.set(m.userId, m.name);

    for (const w of rows) {
      if (w.createdAt > since && w.createdBy !== userId && w.type !== "letter") {
        events.push({ kind: "card", at: w.createdAt, widgetId: w._id, label: labelOf(w.type, w.data), by: names.get(w.createdBy) });
      }
      if (w.type === "poll") {
        const votes = await ctx.db.query("votes").withIndex("by_widget", (q) => q.eq("widgetId", w._id)).take(TAKE);
        for (const vote of votes) {
          if (vote._creationTime > since && vote.userId !== userId) {
            events.push({ kind: "vote", at: vote._creationTime, widgetId: w._id, label: labelOf(w.type, w.data), by: names.get(vote.userId) });
          }
        }
      }
      if (w.type === "spiritBoard") {
        const lock = await ctx.db.query("spiritLocks").withIndex("by_widget", (q) => q.eq("widgetId", w._id)).first();
        if (lock && lock.lockedAt > since) events.push({ kind: "spirit", at: lock.lockedAt, widgetId: w._id, label: lock.answer.slice(0, 40) });
      }
    }

    // card threads: replies on a card (not the space chat, not the recap thread)
    const ids = new Set(widgets.map((w) => w.id));
    const msgs = await ctx.db.query("messages").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).order("desc").take(TAKE);
    for (const m of msgs) {
      if (m.createdAt <= since) break;
      const base = m.widgetId.split("::")[0];
      if (m.userId === userId || !ids.has(base)) continue;
      events.push({ kind: "reply", at: m.createdAt, widgetId: base, label: widgets.find((w) => w.id === base)?.label, by: m.authorName });
    }

    // sealed letters: how many, never what they say
    const letters = await ctx.db.query("letters").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).order("desc").take(50);
    for (const l of letters) {
      if (l.sentAt <= since) break;
      if (member && l.from === member._id) continue;
      events.push({ kind: "letter", at: l.sentAt, widgetId: l.widgetId, label: "sealed letter" });
    }

    // plans that died
    const graves = await ctx.db.query("graveyard").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).order("desc").take(20);
    let note: string | null = null;
    for (const g of graves) {
      if (g.died <= since) break;
      if (g.kind === "plan" && g.widgetId) events.push({ kind: "plan", at: g.died, widgetId: g.widgetId, label: g.name });
      if (g.kind === "pet") note = `${g.name} faded while you were gone`;
    }

    // rsvp / split / claim / check-in carry no card id on the pet's event log: attach each to the newest card of that type
    const pet = await ctx.db.query("familiars").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).order("desc").first();
    for (const e of pet?.events ?? []) {
      const type = KIND_TYPE[e.kind];
      if (!type || e.at <= since || (e.by && e.by === userId)) continue;
      const target = rows.filter((w) => w.type === type).sort((a, b) => b.createdAt - a.createdAt)[0];
      if (target) events.push({ kind: e.kind as DiffEvent["kind"], at: e.at, widgetId: target._id, label: labelOf(target.type, target.data) });
    }
    if (!note && pet && pet.state !== "thriving" && pet.state !== "okay") note = `${pet.name} is ${pet.state === "dead" ? "gone" : pet.state} now`;

    return { since, widgets, events, note };
  },
});

const SYSTEM =
  "You write a short seance for someone who was away from their friend group's shared page, telling them what moved while they were gone. " +
  'Reply as JSON {"lines":[{"text":"...","widgetId":"..."}]}. At most 6 lines, fewer if little happened. ' +
  "Each line is under 16 words, lowercase, warm and specific (what moved, names when given). " +
  "Every line cites exactly one widgetId copied from the list you are given; never invent ids; never put an id in the text. " +
  "For sealed letters say only how many arrived, never guess what they say. No emoji. You only describe; you never change anything.";

async function summonFrom(ctx: { runQuery: any; runMutation: any }, g: Gathered, allowModel: boolean): Promise<SummonResult> {
  const diff: DiffItem[] = buildDiff(g.events, g.since);
  const widgetIds = g.widgets.map((w) => w.id);
  const canned = (): SummonResult => ({ since: g.since, lines: cannedLines(diff), note: g.note, source: "canned" });
  if (diff.length === 0) return canned();
  if (allowModel) {
    const user = JSON.stringify({
      awayHours: Math.round((Date.now() - g.since) / 3_600_000),
      moved: diff.map((d) => ({ widgetId: d.widgetId, what: d.kind, card: d.label, times: d.count, by: d.by.slice(0, 3) })),
    });
    const out = await completeJsonWithUsage({ job: "recap", system: SYSTEM, user, maxTokens: 500 });
    if (out.usage) {
      await ctx.runMutation(internal.guard.noteSpend, {
        calls: [{ model: "mid", prompt: out.usage.prompt_tokens ?? 0, completion: out.usage.completion_tokens ?? 0, job: "recap", ms: out.ms }],
      });
    }
    const lines = validateLines(out.json?.lines, widgetIds);
    if (lines.length > 0) return { since: g.since, lines, note: g.note, source: "model" };
  }
  return canned();
}

/** The member's own seance: seat, rate limit and spend ceiling checked first (guard.voice), canned on any refusal. */
export const summon = action({
  args: { spaceId: v.id("spaces") },
  returns: summonResult,
  handler: async (ctx, { spaceId }): Promise<SummonResult> => {
    const gate = await ctx.runMutation(internal.guard.voice, { spaceId, calls: 1 });
    const userId = gate.ok ? gate.userId : null;
    if (!userId) {
      // refused: still answer from counts, for the caller's own seat
      const me = await ctx.runQuery(internal.seance.seatUser, { spaceId });
      if (!me) throw new Error("not in this room");
      const g = await ctx.runQuery(internal.seance.gather, { spaceId, userId: me, now: Date.now() });
      return await summonFrom(ctx, g, false);
    }
    const g = await ctx.runQuery(internal.seance.gather, { spaceId, userId, now: Date.now() });
    return await summonFrom(ctx, g, true);
  },
});

/** The caller's user id in the room, from the session (actions cannot read the db). */
export const seatUser = internalQuery({
  args: { spaceId: v.id("spaces") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { spaceId }) => (await seatOf(ctx, spaceId))?.userId ?? null,
});

/** Demo and verification: the same seance for a named member, no session. `npx convex run seance:summonAs '{"slug":"coven","name":"wren"}'` */
export const summonAs = internalAction({
  args: { slug: v.string(), name: v.string() },
  returns: v.object({ result: summonResult, diff: v.array(v.any()) }),
  handler: async (ctx, { slug, name }): Promise<{ result: SummonResult; diff: unknown[] }> => {
    const who: { spaceId: Id<"spaces">; userId: string } | null = await ctx.runQuery(internal.seance.findMember, { slug, name });
    if (!who) throw new Error("no such member");
    const under: boolean = await ctx.runQuery(internal.guard.underCeiling, {});
    const g = await ctx.runQuery(internal.seance.gather, { spaceId: who.spaceId, userId: who.userId, now: Date.now() });
    const result = await summonFrom(ctx, g, under);
    return { result, diff: buildDiff(g.events, g.since) };
  },
});

export const findMember = internalQuery({
  args: { slug: v.string(), name: v.string() },
  returns: v.union(v.object({ spaceId: v.id("spaces"), userId: v.string() }), v.null()),
  handler: async (ctx, { slug, name }) => {
    const space = await ctx.db.query("spaces").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!space) return null;
    const members = await ctx.db.query("members").withIndex("by_space", (q) => q.eq("spaceId", space._id)).take(60);
    const m = members.find((x) => x.name.toLowerCase() === name.toLowerCase());
    return m ? { spaceId: space._id, userId: m.userId } : null;
  },
});

/**
 * Demo (U9 step 1): make a member look like they were away for 2 days. Their visits are
 * replaced by one two days ago, and the candle is offered again on their next visit.
 * `npx convex run seance:markAway '{"slug":"coven","name":"wren"}'`
 */
export const markAway = internalMutation({
  args: { slug: v.string(), name: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { slug, name }) => {
    const space = await ctx.db.query("spaces").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!space) return false;
    const members = await ctx.db.query("members").withIndex("by_space", (q) => q.eq("spaceId", space._id)).take(60);
    const member = members.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!member) return false;
    const at = Date.now() - 2 * DAY_MS;
    for (const row of await ctx.db
      .query("visits")
      .withIndex("by_space_member", (q) => q.eq("spaceId", space._id).eq("memberId", member._id).gt("at", at))
      .take(200)) {
      await ctx.db.delete(row._id);
    }
    await ctx.db.insert("visits", { spaceId: space._id, memberId: member._id, at });
    await ctx.db.patch(member._id, { lastVisitAt: at, seanceSeenAt: undefined });
    return true;
  },
});
