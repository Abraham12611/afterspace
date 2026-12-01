import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { rateLimiter } from "./rateLimits";
import type { Doc, Id } from "./_generated/dataModel";
import { canRead, requireSeat, seatOf } from "./seat";
import { recordEvent, touchSpace } from "./activity";
import { widgetsCounter } from "./stats";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "../src/lib/upload";
import { checkLetterText, checkOpenAt, envelopeLine, findFreeSlot, isSealed } from "../src/lib/letters";

/**
 * Sealed letters (F6), the server's half.
 *
 * A letter is a row in `letters` plus an envelope card (`letter`) on the board.
 * The card carries only what everyone may see ("from wren", "to theo · opens
 * tomorrow"). The text and the photo live in the row and leave the server only
 * to the sender and, once it is unlocked AND they opened it, an addressee
 * (docs/plan/03-architecture/security.md). The caller is always the session's
 * seat, never an argument.
 */

const MAX_TO = 50;
const ENVELOPE = { w: 250, h: 170 };

const toValidator = v.union(v.literal("all"), v.array(v.id("members")));

async function memberOf(ctx: QueryCtx, spaceId: Id<"spaces">): Promise<Doc<"members"> | null> {
  const seat = await seatOf(ctx, spaceId);
  if (!seat) return null;
  return await ctx.db
    .query("members")
    .withIndex("by_space_user", (q) => q.eq("spaceId", spaceId).eq("userId", seat.userId))
    .first();
}

/** Is `me` one of the letter's addressees? (The sender is not, unless they wrote to themselves.) */
function addressed(letter: Doc<"letters">, me: Id<"members">): boolean {
  if (letter.to === "all") return letter.from !== me;
  return letter.to.includes(me);
}

/** A stored image that is a real jpg/png/webp within 5 MB, or a ConvexError. */
export async function checkStoredImage(ctx: QueryCtx, storageId: Id<"_storage">): Promise<void> {
  const meta = await ctx.db.system.get("_storage", storageId);
  if (!meta) throw new ConvexError("that photo didn't upload");
  if (!meta.contentType || !(IMAGE_TYPES as readonly string[]).includes(meta.contentType)) throw new ConvexError("photos must be jpg, png or webp");
  if (meta.size > IMAGE_MAX_BYTES) throw new ConvexError("that photo is over 5 mb");
}

async function nameOf(ctx: QueryCtx, id: Id<"members">): Promise<string> {
  return (await ctx.db.get(id))?.name ?? "someone";
}

/** The people a letter is for, as names (empty for "everyone"). */
async function addresseeNames(ctx: QueryCtx, letter: Doc<"letters">): Promise<string[]> {
  if (letter.to === "all") return [];
  return await Promise.all(letter.to.map((id) => nameOf(ctx, id)));
}

const view = v.object({
  id: v.id("letters"),
  widgetId: v.optional(v.id("widgets")),
  fromName: v.string(),
  mine: v.boolean(),
  toAll: v.boolean(),
  toNames: v.array(v.string()),
  openAt: v.optional(v.number()),
  unlocked: v.boolean(),
  sentAt: v.number(),
  /** the caller is an addressee */
  canOpen: v.boolean(),
  iOpened: v.boolean(),
  /** names who opened it; only the sender sees these */
  readBy: v.array(v.string()),
  /** true when the caller may not read the text (not yet opened, or not theirs) */
  sealed: v.boolean(),
  text: v.optional(v.string()),
  photoUrl: v.optional(v.string()),
});

async function shape(ctx: QueryCtx, letter: Doc<"letters">, me: Doc<"members">): Promise<typeof view.type> {
  const mine = letter.from === me._id;
  const canOpen = addressed(letter, me._id);
  const iOpened = letter.openedBy.includes(me._id);
  const [fromName, toNames] = await Promise.all([nameOf(ctx, letter.from), addresseeNames(ctx, letter)]);
  const canReadText = mine || (canOpen && letter.unlocked && iOpened);
  const readBy = mine ? await Promise.all(letter.openedBy.filter((id) => id !== me._id).map((id) => nameOf(ctx, id))) : [];
  const photoUrl = canReadText && letter.photoId ? await ctx.storage.getUrl(letter.photoId) : null;
  return {
    id: letter._id,
    ...(letter.widgetId ? { widgetId: letter.widgetId } : {}),
    fromName,
    mine,
    toAll: letter.to === "all",
    toNames,
    ...(letter.openAt !== undefined ? { openAt: letter.openAt } : {}),
    unlocked: letter.unlocked,
    sentAt: letter.sentAt,
    canOpen,
    iOpened,
    readBy,
    sealed: !canReadText,
    ...(canReadText ? { text: letter.text } : {}),
    ...(photoUrl ? { photoUrl } : {}),
  };
}

/** The letter behind an envelope card, as the caller may see it. Null for a card that isn't a sealed letter (an old emailed one). */
export const forCard = query({
  args: { widgetId: v.string() }, // string: a mock/placeholder card id reads as null instead of crashing the page
  returns: v.union(view, v.null()),
  handler: async (ctx, args) => {
    const widgetId = ctx.db.normalizeId("widgets", args.widgetId);
    if (!widgetId) return null;
    const letter = await ctx.db.query("letters").withIndex("by_widget", (q) => q.eq("widgetId", widgetId)).first();
    if (!letter) return null;
    const me = await memberOf(ctx, letter.spaceId);
    if (!me) return null;
    return await shape(ctx, letter, me);
  },
});

/** The space's newest letters (30), each shaped for the caller: text only for the sender and an addressee who opened it. */
export const forSpace = query({
  args: { spaceId: v.id("spaces") },
  returns: v.array(view),
  handler: async (ctx, { spaceId }) => {
    if (!(await canRead(ctx, spaceId))) return [];
    const me = await memberOf(ctx, spaceId);
    if (!me) return [];
    const rows = await ctx.db.query("letters").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).order("desc").take(30);
    return await Promise.all(rows.map((row) => shape(ctx, row, me)));
  },
});

/** The people a letter can be addressed to: everyone in the space but the caller, with whether they are away now. */
export const recipients = query({
  args: { spaceId: v.id("spaces") },
  returns: v.array(v.object({ id: v.id("members"), userId: v.string(), name: v.string(), color: v.string(), emoji: v.optional(v.string()), away: v.boolean() })),
  handler: async (ctx, { spaceId }) => {
    const me = await memberOf(ctx, spaceId);
    if (!me) return [];
    const rows = await ctx.db.query("members").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).take(200);
    return rows
      .filter((m) => m._id !== me._id)
      .map((m) => ({ id: m._id, userId: m.userId, name: m.name, color: m.color, emoji: m.emoji, away: m.awayMessage !== undefined || m.idleSince !== undefined }));
  },
});

/** Send a letter: the row, the envelope card on the board, and (for a dated one) the scheduled unlock. */
export const send = mutation({
  args: {
    spaceId: v.id("spaces"),
    to: toValidator,
    text: v.string(),
    photoId: v.optional(v.id("_storage")),
    openAt: v.optional(v.number()),
  },
  returns: v.object({ letterId: v.id("letters"), widgetId: v.id("widgets"), sealed: v.boolean() }),
  handler: async (ctx, args) => {
    await requireSeat(ctx, args.spaceId);
    const me = await memberOf(ctx, args.spaceId);
    if (!me) throw new ConvexError("not in this space");
    const now = Date.now();

    const text = checkLetterText(args.text);
    if (!text.ok) throw new ConvexError(text.why === "empty" ? "write something first" : "letters are 2,000 characters at most");
    const seal = checkOpenAt(args.openAt, now);
    if (!seal.ok) throw new ConvexError(seal.why === "far" ? "a letter can wait a year at most" : "that open date doesn't look right");

    let to: Id<"members">[] | "all";
    let names: string[] = [];
    if (args.to === "all") {
      to = "all";
    } else {
      const ids = [...new Set(args.to)];
      if (ids.length === 0 || ids.length > MAX_TO) throw new ConvexError("pick who it's for");
      for (const id of ids) {
        const m = await ctx.db.get(id);
        if (!m || m.spaceId !== args.spaceId) throw new ConvexError("that person isn't in this space");
        names.push(m.name);
      }
      to = ids;
    }
    if (args.photoId) await checkStoredImage(ctx, args.photoId);
    const limit = await rateLimiter.limit(ctx, "lettersPerPerson", { key: me.userId });
    if (!limit.ok) throw new ConvexError("slow down, that's a lot of letters");

    const sealed = isSealed(seal.openAt, now);
    const letterId = await ctx.db.insert("letters", {
      spaceId: args.spaceId,
      from: me._id,
      to,
      text: text.text,
      ...(args.photoId ? { photoId: args.photoId } : {}),
      ...(seal.openAt !== undefined ? { openAt: seal.openAt } : {}),
      unlocked: !sealed,
      openedBy: [],
      sentAt: now,
    });

    const board = await ctx.db.query("widgets").withIndex("by_space", (q) => q.eq("spaceId", args.spaceId)).collect();
    const slot = findFreeSlot(board, ENVELOPE);
    const widgetId = await ctx.db.insert("widgets", {
      spaceId: args.spaceId,
      type: "letter",
      ...slot,
      ...ENVELOPE,
      z: board.reduce((hi, w) => Math.max(hi, w.z), 0) + 1,
      // nothing private here: who it's from, who it's for, when it opens
      data: {
        from: me.name.toLowerCase(),
        subject: envelopeLine(names, to === "all", seal.openAt, now),
        receivedAt: now,
        sealed: true,
      },
      createdBy: me.userId,
      createdAt: now,
    });
    await widgetsCounter.inc(ctx);
    await ctx.db.patch(letterId, { widgetId });

    if (sealed && seal.openAt !== undefined) await ctx.scheduler.runAt(seal.openAt, internal.letters.unlock, { letterId });
    await touchSpace(ctx, args.spaceId, now);
    await recordEvent(ctx, args.spaceId, "letter", now);
    return { letterId, widgetId, sealed };
  },
});

/** Scheduled at `openAt`: unlocks a dated letter and updates its envelope line. Safe to run twice. */
export const unlock = internalMutation({
  args: { letterId: v.id("letters") },
  returns: v.null(),
  handler: async (ctx, { letterId }) => {
    const letter = await ctx.db.get(letterId);
    if (!letter || letter.unlocked) return null;
    await ctx.db.patch(letterId, { unlocked: true });
    if (letter.widgetId) {
      const widget = await ctx.db.get(letter.widgetId);
      if (widget && widget.type === "letter") {
        const names = await addresseeNames(ctx, letter);
        await ctx.db.patch(widget._id, {
          data: { ...(widget.data as object), subject: `${envelopeLine(names, letter.to === "all", undefined, Date.now())} · ready to open` },
        });
      }
    }
    return null;
  },
});

/** An addressee opens an unlocked letter. Records who, once; the sender then sees "read by". Returns whether it opened. */
export const open = mutation({
  args: { letterId: v.id("letters") },
  returns: v.object({ ok: v.boolean(), why: v.optional(v.union(v.literal("locked"), v.literal("not-yours"))) }),
  handler: async (ctx, { letterId }) => {
    const letter = await ctx.db.get(letterId);
    if (!letter) return { ok: false, why: "not-yours" as const };
    const me = await memberOf(ctx, letter.spaceId);
    if (!me || !addressed(letter, me._id)) return { ok: false, why: "not-yours" as const };
    // the clock is the backstop if the scheduled unlock is late
    const open = letter.unlocked || (letter.openAt !== undefined && letter.openAt <= Date.now());
    if (!open) return { ok: false, why: "locked" as const };
    if (!letter.unlocked) await ctx.db.patch(letterId, { unlocked: true });
    if (!letter.openedBy.includes(me._id)) {
      await ctx.db.patch(letterId, { openedBy: [...letter.openedBy, me._id] });
      await recordEvent(ctx, letter.spaceId, "letter");
    }
    return { ok: true };
  },
});
