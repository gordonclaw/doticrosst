import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import { siteAddress } from "./lib/siteAddress.js";

test("siteAddress", () => {
  assert.equal(siteAddress(" MySite.co.uk "), "https://mysite.co.uk/");
  assert.equal(siteAddress("http://a.com/shop?x=1"), "http://a.com/shop?x=1");
  for (const bad of ["", "hello", "javascript:alert(1)", "ftp://a.com", "127.0.0.1", "localhost", "a b.com", "https://me:pw@a.com", null])
    assert.equal(siteAddress(bad), null, String(bad));
});

test("site-check saves a clean address and refuses a bad one", async () => {
  const saved = [];
  const DB = { prepare: () => ({ bind: (...v) => ({ run: async () => saved.push(v) }) }) };
  const mails = [];
  const LEADS = { send: async (m) => { mails.push(m); throw new Error("mail is down"); } }; // a lead still saves when the email fails
  const ctx = { waitUntil: (p) => p };
  const send = (fields) => worker.fetch(new Request("https://doticrosst.com/api/enquiry", { method: "POST", body: JSON.stringify({ form: "site-check", fields }) }), { DB, LEADS }, ctx);
  assert.equal((await send({ website_url: "mysite.co.uk", email: "a@b.com" })).status, 200);
  assert.equal(JSON.parse(saved[0][3]).website_url, "https://mysite.co.uk/");
  assert.equal((await send({ business: " ", email: "a@b.com" })).status, 400);
  assert.equal((await send({ website_url: "mysite.co.uk", email: "nope" })).status, 400);
  assert.equal(saved.length, 2); // the enquiry, and its lead in the CRM
  assert.equal(mails.length, 1);
  assert.equal(mails[0].subject, "New lead: mysite.co.uk");
  assert.equal(mails[0].replyTo, "a@b.com");
  assert.equal((await send({ business: "www.mysite.co.uk", email: "a@b.com" })).status, 200);
  assert.equal(JSON.parse(saved[2][3]).website_url, "https://www.mysite.co.uk/");
  assert.equal((await send({ business: "St. Mary's Coffee, Leeds", email: "a@b.com" })).status, 200);
  assert.equal(JSON.parse(saved[4][3]).business_name, "St. Mary's Coffee, Leeds");
  assert.equal(JSON.parse(saved[4][3]).website_url, undefined);
  assert.equal(mails[2].subject, "New lead: St. Mary's Coffee, Leeds");
});
