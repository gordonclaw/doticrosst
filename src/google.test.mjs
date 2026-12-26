import test from "node:test";
import assert from "node:assert/strict";
import { google, readPlaces } from "./google.js";
import { presence, gap } from "./lib/presence.js";

test("keeps only the business asked for, with its newest review", () => {
  const rows = readPlaces([
    { displayName: { text: "Boombarbers Leith" }, rating: 4.9, userRatingCount: 310, reviews: [{ publishTime: "2026-01-02T10:00:00Z" }, { publishTime: "2026-12-01T10:00:00Z" }] },
    { displayName: { text: "BoomBarbers" } }, { displayName: { text: "Someone Else" } },
  ], "Boombarbers");
  assert.equal(rows.length, 2); assert.equal(rows[0].newest, "2026-12-01"); assert.equal(rows[1].newest, null);
  assert.equal(readPlaces([{ displayName: { text: "Pixi" } }], "Pixi Hairdressing")[0].unsure, false);
  const near = readPlaces([{ displayName: { text: "Bo Chic & Collective Beauty" } }, { displayName: { text: "Other" } }], "Bo Chick");
  assert.equal(near.length, 1); assert.equal(near[0].unsure, true);
});

test("off without a key, and stops before Google would charge", async () => {
  assert.deepEqual(await google({}, {}), { off: true });
  const DB = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 951 }) }) }) };
  assert.match((await google({ GOOGLE_PLACES_KEY: "x", DB }, { business: "A" })).error, /used up/);
});

test("a busy business with a dead website comes before a quiet one", () => {
  const busy = { shops: 7, booking: "Booksy", score: 0 }, quiet = { score: 0 }, fine = { shops: 7, booking: "x", instagram: "x", facebook: "x", tiktok: "x", score: 10 };
  assert.equal(presence(busy).score, 6); assert.equal(presence(fine).score, 10); assert.equal(presence(quiet).why, "nothing found yet");
  assert.ok(gap(busy) > gap(quiet) && gap(quiet) >= gap(fine));
});
