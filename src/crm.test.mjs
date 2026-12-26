import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.js";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../d1/schema.sql", import.meta.url), "utf8"));
const DB = { prepare: (sql) => { const s = db.prepare(sql); let v = []; const o = { bind: (...x) => ((v = x), o), run: async () => s.run(...v), first: async () => s.get(...v) ?? null, all: async () => ({ results: s.all(...v) }) }; return o; } };
const env = { DB, CRM_PASSWORD: "right-password", LEADS: { send: async () => {} } };
const O = "https://doticrosst.com";
const call = (method, path, body, cookie = "", origin = O) => worker.fetch(new Request(O + path, { method, headers: { cookie, origin }, body: body && JSON.stringify(body) }), env, { waitUntil() {} });
const signIn = async () => (await call("POST", "/api/crm/login", { password: "right-password" })).headers.get("set-cookie").split(";")[0];

test("nothing without the password", async () => {
  assert.equal((await call("GET", "/api/crm/leads")).status, 401);
  assert.equal((await call("PATCH", "/api/crm/leads/1", { stage: "Won" })).status, 401);
  assert.equal((await call("GET", "/api/crm/leads/1/google")).status, 401);
  assert.equal((await call("POST", "/api/crm/login", { password: "wrong" })).status, 401);
  assert.equal((await call("GET", "/api/crm/leads", null, `crm=${Date.now() + 1e9}.${"0".repeat(64)}`)).status, 401);
  const old = (await signIn()).replace(/=\d+/, "=" + (Date.now() + 9e12));
  assert.equal((await call("GET", "/api/crm/leads", null, old)).status, 401, "expiry cannot be changed");
  assert.equal((await call("POST", "/api/crm/login", { password: "right-password" }, "", "https://evil.com")).status, 403);
});

test("add, change, refuse nonsense", async () => {
  const c = await signIn();
  const lead = await (await call("POST", "/api/crm/leads", { business: "Hely", website: "www.helyhairstudio.co.uk", id: 99, created_at: "x" }, c)).json();
  assert.equal(lead.site, "helyhairstudio.co.uk"); assert.equal(lead.stage, "New"); assert.notEqual(lead.created_at, "x");
  const p = (b) => call("PATCH", `/api/crm/leads/${lead.id}`, b, c);
  const won = await (await p({ stage: "Estimate sent", price: "750", monthly: 25, follow_up: "2027-01-05" })).json();
  assert.equal(won.price, 750); assert.equal(won.business, "Hely");
  for (const bad of [{ stage: "Nope" }, { price: "abc" }, { price: -1 }, { shops: "two" }, { shops: 0 }, { legal: "Charity" }, { monthly: "x" }, { instagram: "https://evil.com/instagram.com" }, { facebook: "javascript:alert(1)" }, { follow_up: "soon" }, { business: " " }, { website: "nope" }, { nothing: 1 }]) assert.equal((await p(bad)).status, 400, JSON.stringify(bad));
  const soc = await (await call("POST", "/api/crm/leads", { business: "S", instagram: "@hely.hair", facebook: "https://m.facebook.com/hely", tiktok: "hely" }, c)).json();
  assert.deepEqual([soc.instagram, soc.facebook, soc.tiktok], ["https://www.instagram.com/hely.hair", "https://m.facebook.com/hely", "https://www.tiktok.com/@hely"]);
  db.exec("delete from lead_history where lead_id = 2; delete from leads where id = 2");
  assert.equal((await (await p({ stage: "Closed" })).json()).stage, "Closed"); await p({ stage: "Estimate sent" });
  assert.equal((await (await p({ stage: "WIP" })).json()).stage, "WIP"); await p({ stage: "Estimate sent" });
  assert.equal((await (await p({ contacted_by: "Phone" })).json()).contacted_by, "Phone");
  const co = await (await p({ legal: "Limited company", company: "HELY LTD SC1" })).json(); assert.deepEqual([co.legal, co.company], ["Limited company", "HELY LTD SC1"]);
  assert.equal((await (await p({ legal: "", company: "" })).json()).legal, null);
  assert.equal((await (await p({ address: " 25 Clarence Drive, Glasgow G12 9QN " })).json()).address, "25 Clarence Drive, Glasgow G12 9QN");
  await p({ stage: "Estimate sent" }); // no change, so no new line
  const h = await (await call("GET", `/api/crm/leads/${lead.id}/history`, null, c)).json();
  assert.deepEqual(h.map((x) => [x.field, x.old, x.new].join("|")).sort(), ["added||Added by hand", "address||25 Clarence Drive, Glasgow G12 9QN", "company|HELY LTD SC1|", "company||HELY LTD SC1", "contacted_by||Phone", "follow_up||2027-01-05", "legal|Limited company|", "legal||Limited company", "monthly||25.0", "price||750.0", "stage|Closed|Estimate sent", "stage|Estimate sent|Closed", "stage|Estimate sent|WIP", "stage|New|Estimate sent", "stage|WIP|Estimate sent"]);
  assert.equal((await call("GET", `/api/crm/leads/${lead.id}/history`)).status, 401);
  assert.equal((await call("POST", "/api/crm/leads", { business: "Twin", website: "https://helyhairstudio.co.uk/x" }, c)).status, 409);
  assert.equal((await call("PATCH", "/api/crm/leads/12345", { notes: "x" }, c)).status, 404);
});

test("a website form joins the lead we already have and keeps our work", async () => {
  const c = await signIn();
  await call("PATCH", "/api/crm/leads/1", { notes: "Rang them" }, c);
  const form = (fields, f = "site-check") => call("POST", "/api/enquiry", { form: f, fields });
  assert.equal((await form({ website_url: "helyhairstudio.co.uk", email: "a@b.com" })).status, 200);
  assert.equal((await form({ website_url: "new-shop.co.uk", email: "c@d.com" })).status, 200);
  assert.equal((await form({ name: "Jo", email: "jo@d.com", message: "Hello" }, "contact")).status, 200);
  const all = await (await call("GET", "/api/crm/leads", null, c)).json();
  assert.equal(all.length, 3);
  const hely = all.find((l) => l.site === "helyhairstudio.co.uk");
  assert.equal(hely.stage, "Estimate sent"); assert.equal(hely.price, 750); assert.equal(hely.email, "a@b.com"); assert.equal(hely.business, "Hely");
  assert.match(hely.notes, /came in through the website[\s\S]*Rang them/);
  assert.match(all.find((l) => l.business === "Jo").notes, /message: Hello/);
});
