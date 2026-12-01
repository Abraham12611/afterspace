// Dev check for F6 (sealed letters) and F7 (receipt read) against the dev deployment.
// Two guest sessions join the "coven" space. Usage: node scripts/verify-f6-f7.mjs [letters|receipt|all]
import { ConvexHttpClient } from "convex/browser";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { api } from "../convex/_generated/api.js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]),
);
const url = env.VITE_CONVEX_URL;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const which = process.argv[2] ?? "all";

async function guest() {
  const c = new ConvexHttpClient(url);
  const res = await c.action("auth:signIn", { provider: "anonymous", params: {} });
  c.setAuth(res.tokens.token);
  return c;
}

const a = await guest();
const b = await guest();
const c = await guest();
const { space } = await a.query(api.spaces.getSpaceWithWidgets, { slug: "coven" });
const spaceId = space._id;
const join = (cl, name) => cl.mutation(api.spaces.joinDemoSpace, { spaceId, userId: "x", name, color: "#c06" });
const aId = await join(a, "verifier-a");
const bId = await join(b, "verifier-b");
await join(c, "verifier-c");
console.log("members", aId, bId);

if (which === "letters" || which === "all") {
  const openAt = Date.now() + 60_000;
  const sent = await a.mutation(api.letters.send, { spaceId, to: [bId], text: "secret words for b only", openAt });
  console.log("sent", sent);
  const show = async (label) => {
    for (const [who, cl] of [["A(sender)", a], ["B(addressee)", b], ["C(other)", c]]) {
      const v = await cl.query(api.letters.forCard, { widgetId: sent.widgetId });
      console.log(label, who, JSON.stringify({ sealed: v?.sealed, text: v?.text, unlocked: v?.unlocked, canOpen: v?.canOpen, toNames: v?.toNames, readBy: v?.readBy }));
    }
  };
  await show("t0");
  console.log("B open early:", await b.mutation(api.letters.open, { letterId: sent.letterId }));
  console.log("C open:", await c.mutation(api.letters.open, { letterId: sent.letterId }));
  console.log("waiting 70s for the scheduled unlock...");
  await sleep(70_000);
  await show("unlocked");
  console.log("B open:", await b.mutation(api.letters.open, { letterId: sent.letterId }));
  console.log("C open:", await c.mutation(api.letters.open, { letterId: sent.letterId }));
  await show("opened");
  const widgets = (await a.query(api.spaces.getSpaceWithWidgets, { slug: "coven" })).widgets;
  console.log("card data:", JSON.stringify(widgets.find((w) => w._id === sent.widgetId)?.data));
}

if (which === "receipt" || which === "all") {
  const uploadUrl = await a.mutation(api.photos.generateUploadUrl, {});
  const bytes = readFileSync("public/demo/receipt-sample.jpg");
  const up = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: bytes });
  const { storageId } = await up.json();
  console.log("uploaded", storageId, bytes.length);
  const receiptId = await a.mutation(api.receipts.begin, { spaceId, storageId });
  const out = await a.action(api.receipts.read, { receiptId });
  console.log("receipts.read ->", JSON.stringify(out));
  if (out.read) {
    const people = await a.query(api.receipts.people, { spaceId });
    const inIds = people.filter((p) => !p.away && /^verifier/.test(p.name)).map((p) => p.id);
    const done = await a.mutation(api.receipts.confirm, { spaceId, receiptId, read: out.read, inIds });
    console.log("confirm ->", JSON.stringify(done));
    const w = (await a.query(api.spaces.getSpaceWithWidgets, { slug: "coven" })).widgets.find((x) => x._id === done.widgetId);
    console.log("split card:", JSON.stringify(w.data));
  }
  // limits + validation
  try {
    await a.mutation(api.receipts.confirm, { spaceId, read: { merchant: "x", totalCents: 0, currency: "USD" }, inIds: [aId] });
  } catch (e) {
    console.log("zero total rejected:", String(e.data ?? e.message).slice(0, 80));
  }
}
void execSync;
