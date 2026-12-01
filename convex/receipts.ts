import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { action, internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { requireSeat, seatOf } from "./seat";
import { rateLimiter } from "./rateLimits";
import { checkStoredImage } from "./letters";
import { completeJsonWithUsage, openrouterKey } from "./openrouter";
import { recordEvent, touchSpace } from "./activity";
import { widgetsCounter } from "./stats";
import { findFreeSlot } from "../src/lib/letters";
import { parseReceiptJson, splitEvenly, splitLine, type ReceiptRead } from "../src/lib/receipt";

/**
 * Receipt photo -> split (F7), the server's half.
 *
 * `begin` (mutation): seat, image check, per-person and per-space-per-day
 * limits, then a `receipts` row. `read` (action): spend guard, one vision call
 * through convex/openrouter.ts, the answer validated by parseReceiptJson. The
 * model only proposes {merchant, total, currency, date}. `confirm` (mutation)
 * is the payer's: the split math is code (splitEvenly) and members come from
 * the database, never from the model.
 */

const readValue = v.object({ merchant: v.string(), totalCents: v.number(), currency: v.string(), date: v.optional(v.string()) });

export const SYSTEM = [
  "You read one photographed receipt and answer with one JSON object, nothing else.",
  'Shape: {"merchant": string, "total": number, "currency": string, "date": string}.',
  "merchant: the shop or restaurant name as printed. total: the final amount paid including tax and tip, as a plain number with a decimal point (84.00), never a string.",
  "currency: the 3-letter ISO code (USD, EUR, GBP). If only a $ sign is shown, use USD. date: YYYY-MM-DD, or an empty string if you cannot read it.",
  "If the image is not a receipt or the total is unreadable, answer {\"merchant\":\"\",\"total\":0,\"currency\":\"\",\"date\":\"\"}.",
].join(" ");

function base64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

export type ReadOutcome =
  | { ok: true; read: ReceiptRead; raw: Record<string, unknown>; ms: number }
  | { ok: false; why: "no-key" | "spent" | "unreadable" | "missing"; raw?: Record<string, unknown> | null; ms: number };

/** The one model call: image from storage -> vision job -> validated read. Shared by the app action and the dev check. */
async function readStored(ctx: ActionCtx, storageId: Id<"_storage">): Promise<ReadOutcome> {
  if (!openrouterKey()) return { ok: false, why: "no-key", ms: 0 };
  if (!(await ctx.runQuery(internal.guard.underCeiling, {}))) return { ok: false, why: "spent", ms: 0 };
  const blob = await ctx.storage.get(storageId);
  if (!blob) return { ok: false, why: "missing", ms: 0 };
  const url = `data:${blob.type || "image/jpeg"};base64,${base64(new Uint8Array(await blob.arrayBuffer()))}`;
  const { json, usage, ms } = await completeJsonWithUsage({
    job: "receipt",
    system: SYSTEM,
    user: "Read this receipt.",
    images: [url],
  });
  await ctx.runMutation(internal.guard.noteSpend, {
    calls: [{ model: "vision", prompt: usage?.prompt_tokens ?? 0, completion: usage?.completion_tokens ?? 0, job: "receipt", ms }],
  });
  const read = parseReceiptJson(json);
  return read && json ? { ok: true, read, raw: json, ms } : { ok: false, why: "unreadable", raw: json, ms };
}

/** Start a receipt: the photo is in storage; check it and the limits, open a row. */
export const begin = mutation({
  args: { spaceId: v.id("spaces"), storageId: v.id("_storage") },
  returns: v.id("receipts"),
  handler: async (ctx, { spaceId, storageId }) => {
    const seat = await requireSeat(ctx, spaceId);
    await checkStoredImage(ctx, storageId);
    const person = await rateLimiter.limit(ctx, "receiptPerPerson", { key: seat.userId });
    if (!person.ok) throw new ConvexError("slow down, try again in a minute");
    const day = await rateLimiter.limit(ctx, "receiptSpaceDay", { key: spaceId });
    if (!day.ok) throw new ConvexError("that's 20 receipts today, type this one in");
    const me = await ctx.db.query("members").withIndex("by_space_user", (q) => q.eq("spaceId", spaceId).eq("userId", seat.userId)).first();
    if (!me) throw new ConvexError("not in this space");
    return await ctx.db.insert("receipts", { spaceId, uploadedBy: me._id, storageId, status: "reading", at: Date.now() });
  },
});

export const forRead = internalQuery({
  args: { receiptId: v.id("receipts") },
  returns: v.union(v.null(), v.object({ storageId: v.id("_storage"), userId: v.string(), status: v.string() })),
  handler: async (ctx, { receiptId }) => {
    const row = await ctx.db.get(receiptId);
    if (!row) return null;
    const member = await ctx.db.get(row.uploadedBy);
    return member ? { storageId: row.storageId, userId: member.userId, status: row.status } : null;
  },
});

export const setResult = internalMutation({
  args: { receiptId: v.id("receipts"), read: v.optional(readValue) },
  returns: v.null(),
  handler: async (ctx, { receiptId, read }) => {
    const row = await ctx.db.get(receiptId);
    if (!row || row.status === "confirmed") return null;
    await ctx.db.patch(receiptId, read ? { status: "read", read } : { status: "failed" });
    return null;
  },
});

/** Read the photo. Never throws to the screen: any failure is `{ read: null, why }` and the sheet shows manual entry. */
export const read = action({
  args: { receiptId: v.id("receipts") },
  returns: v.object({ read: v.union(readValue, v.null()), why: v.optional(v.string()) }),
  handler: async (ctx, { receiptId }) => {
    const userId = await getAuthUserId(ctx);
    const row = await ctx.runQuery(internal.receipts.forRead, { receiptId });
    if (!userId || !row || row.userId !== userId || row.status !== "reading") return { read: null, why: "not-yours" };
    let outcome: ReadOutcome;
    try {
      outcome = await readStored(ctx, row.storageId);
    } catch {
      outcome = { ok: false, why: "unreadable", ms: 0 };
    }
    await ctx.runMutation(internal.receipts.setResult, { receiptId, ...(outcome.ok ? { read: outcome.read } : {}) });
    return outcome.ok ? { read: outcome.read } : { read: null, why: outcome.why };
  },
});

/** Everyone in the space (the payer included) with whether they are away, for the "who's in" picker. */
export const people = query({
  args: { spaceId: v.id("spaces") },
  returns: v.array(v.object({ id: v.id("members"), name: v.string(), color: v.string(), emoji: v.optional(v.string()), away: v.boolean(), isMe: v.boolean() })),
  handler: async (ctx, { spaceId }) => {
    const seat = await seatOf(ctx, spaceId);
    if (!seat) return [];
    const rows = await ctx.db.query("members").withIndex("by_space", (q) => q.eq("spaceId", spaceId)).take(200);
    return rows.map((m) => ({
      id: m._id,
      name: m.name,
      color: m.color,
      emoji: m.emoji,
      away: m.awayMessage !== undefined || m.idleSince !== undefined,
      isMe: m.userId === seat.userId,
    }));
  },
});

type Row = { name: string; userId?: string; owes: number; paid: number };
const money = (n: number) => Math.round(n * 100) / 100;

/**
 * The payer confirms a split. `receiptId` is optional (manual entry has no
 * photo). The values are re-validated here; the shares are splitEvenly of the
 * total across `inIds`; the payer is the caller. The line lands on `widgetId`
 * if it is an expenseSplit card in this space, else the space's first one,
 * else a new card.
 */
export const confirm = mutation({
  args: {
    spaceId: v.id("spaces"),
    receiptId: v.optional(v.id("receipts")),
    widgetId: v.optional(v.id("widgets")),
    read: readValue,
    inIds: v.array(v.id("members")),
  },
  returns: v.object({ widgetId: v.id("widgets"), line: v.string(), shares: v.array(v.number()) }),
  handler: async (ctx, args) => {
    const seat = await requireSeat(ctx, args.spaceId);
    const payer = await ctx.db.query("members").withIndex("by_space_user", (q) => q.eq("spaceId", args.spaceId).eq("userId", seat.userId)).first();
    if (!payer) throw new ConvexError("not in this space");
    const read = parseReceiptJson({ merchant: args.read.merchant, total: args.read.totalCents / 100, currency: args.read.currency, date: args.read.date });
    if (!read) throw new ConvexError("check the amount and currency");

    const ids = [...new Set(args.inIds)];
    if (ids.length === 0 || ids.length > 50) throw new ConvexError("pick who's in");
    const people: Doc<"members">[] = [];
    for (const id of ids) {
      const m = await ctx.db.get(id);
      if (!m || m.spaceId !== args.spaceId) throw new ConvexError("that person isn't in this space");
      people.push(m);
    }

    let receipt: Doc<"receipts"> | null = null;
    if (args.receiptId) {
      receipt = await ctx.db.get(args.receiptId);
      if (!receipt || receipt.spaceId !== args.spaceId || receipt.uploadedBy !== payer._id) throw new ConvexError("that receipt isn't yours");
      if (receipt.status === "confirmed") throw new ConvexError("already added");
    }

    const shares = splitEvenly(read.totalCents, people.length);
    const line = splitLine(read, shares);
    const board = await ctx.db.query("widgets").withIndex("by_space", (q) => q.eq("spaceId", args.spaceId)).collect();
    const picked = args.widgetId ? board.find((w) => w._id === args.widgetId && w.type === "expenseSplit") : undefined;
    const card = picked ?? board.find((w) => w.type === "expenseSplit");

    // the ledger: the payer fronted the total, each other person owes their share
    const rows: Row[] = card ? [...((card.data as { splits?: Row[] }).splits ?? [])] : [];
    const rowOf = (m: Doc<"members">) => {
      let i = rows.findIndex((r) => r.userId === m.userId);
      if (i < 0) i = rows.findIndex((r) => !r.userId && r.name.toLowerCase() === m.name.toLowerCase());
      if (i < 0) {
        rows.push({ name: m.name, userId: m.userId, owes: 0, paid: 0 });
        i = rows.length - 1;
      } else if (!rows[i].userId) rows[i] = { ...rows[i], userId: m.userId };
      return rows[i];
    };
    rowOf(payer).paid = money(rowOf(payer).paid + read.totalCents / 100);
    people.forEach((m, i) => {
      if (m._id !== payer._id) rowOf(m).owes = money(rowOf(m).owes + shares[i] / 100);
    });
    // keep one balance per person, the way the card shows it: owes, or paid
    const balanced = rows.map((r) => {
      const net = money(r.paid - r.owes);
      return { ...r, paid: net > 0 ? net : 0, owes: net < 0 ? -net : 0 };
    });
    const prior = card ? Number((card.data as { total?: number }).total) || 0 : 0;
    const data = {
      title: card ? String((card.data as { title?: string }).title ?? "expenses") : "expenses",
      total: money(prior + read.totalCents / 100),
      splits: balanced,
      lastEmail: { who: payer.name.toLowerCase(), amount: read.totalCents / 100, label: read.merchant.toLowerCase(), because: line },
    };

    const now = Date.now();
    let widgetId: Id<"widgets">;
    if (card) {
      await ctx.db.patch(card._id, { data });
      widgetId = card._id;
    } else {
      const size = { w: 260, h: 205 };
      widgetId = await ctx.db.insert("widgets", {
        spaceId: args.spaceId,
        type: "expenseSplit",
        ...findFreeSlot(board, size),
        ...size,
        z: board.reduce((hi, w) => Math.max(hi, w.z), 0) + 1,
        data,
        createdBy: seat.userId,
        createdAt: now,
      });
      await widgetsCounter.inc(ctx);
    }
    if (receipt) await ctx.db.patch(receipt._id, { status: "confirmed", read, widgetId });
    await touchSpace(ctx, args.spaceId, now);
    await recordEvent(ctx, args.spaceId, "split", now);
    return { widgetId, line, shares };
  },
});

// dev checks (`npx convex run`): internal, never callable from a browser

/** A one-time upload URL, so a script can store a file without a session. */
export const devUploadUrl = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => await ctx.storage.generateUploadUrl(),
});

/** Run the real read on a stored image, and report what the model said. */
export const devRead = internalAction({
  args: { storageId: v.id("_storage") },
  returns: v.any(),
  handler: async (ctx, { storageId }) => await readStored(ctx, storageId),
});
