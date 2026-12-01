import { defineTable } from "convex/server";
import { v } from "convex/values";

/** Sealed letters and receipt photos: the in-app replacements for upstream's email inbox (features F6, F7). */

/** A sealed letter. Only addressees may read `text`; everyone else sees "sealed letter to theo". */
export const letters = defineTable({
  spaceId: v.id("spaces"),
  from: v.id("members"),
  to: v.union(v.literal("all"), v.array(v.id("members"))),
  text: v.string(), // max 2,000 chars, checked in the mutation
  photoId: v.optional(v.id("_storage")),
  openAt: v.optional(v.number()), // time capsule: locked until then
  unlocked: v.boolean(), // set by the scheduled unlock (or true at send when no openAt)
  openedBy: v.array(v.id("members")),
  widgetId: v.optional(v.id("widgets")), // the envelope card on the board
  sentAt: v.number(),
})
  .index("by_space", ["spaceId", "sentAt"])
  .index("by_widget", ["widgetId"]);

/** A receipt photo on its way to a split. The model only proposes; the payer confirms. */
export const receipts = defineTable({
  spaceId: v.id("spaces"),
  uploadedBy: v.id("members"),
  storageId: v.id("_storage"),
  status: v.union(v.literal("reading"), v.literal("read"), v.literal("failed"), v.literal("confirmed")),
  read: v.optional(v.object({
    merchant: v.string(),
    totalCents: v.number(),
    currency: v.string(),
    date: v.optional(v.string()),
  })),
  widgetId: v.optional(v.id("widgets")), // the split card it was confirmed into
  at: v.number(),
}).index("by_space", ["spaceId", "at"]);
