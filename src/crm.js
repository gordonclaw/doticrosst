// The private CRM's API: /api/crm/*. One password (secret CRM_PASSWORD), then a signed cookie for 30 days.
import { google } from "./google.js";
import { siteAddress } from "./lib/siteAddress.js";

export const LEGAL = ["Limited company", "Probably limited", "Sole trader"]; // empty = not known. Only the first may be emailed without asking (PECR).
export const STAGES = ["New", "WIP", "Contacted", "Estimate sent", "Won", "Lost", "Closed"]; // Closed = the business has shut, we did not lose it
const TEXT = { business: 200, city: 100, platform: 50, booking: 100, why: 500, company: 200, address: 300, contact: 200, email: 200, phone: 50, contacted_by: 50, notes: 20000 };
const SOCIAL = { instagram: "instagram.com", facebook: "facebook.com", tiktok: "tiktok.com" };
const DAYS = 30;
const reply = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
export const siteKey = (website) => (website ? new URL(website).hostname.replace(/^www\./, "") : null);

async function sign(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.CRM_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const same = (a, b) => a.length === b.length && [...a].reduce((n, c, i) => n | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;

async function signedIn(req, env) {
  const [until, mac] = (req.headers.get("cookie")?.match(/(?:^|;\s*)crm=([^;]+)/)?.[1] ?? "").split(".");
  return Boolean(mac) && Number(until) > Date.now() && same(mac, await sign(env, `crm:${until}`));
}

/** Keeps only known fields, in a safe shape. Throws a message for the person when one is wrong. */
export function cleanLead(body) {
  const out = {};
  for (const [k, max] of Object.entries(TEXT)) if (k in body) out[k] = String(body[k] ?? "").trim().slice(0, max) || (k === "notes" ? "" : null);
  if ("business" in out && !out.business) throw new Error("The business needs a name");
  if ("website" in body) {
    out.website = body.website ? siteAddress(body.website) : null;
    if (body.website && !out.website) throw new Error("That is not a website address");
    out.site = siteKey(out.website);
  }
  for (const [k, host] of Object.entries(SOCIAL)) if (k in body) {
    const v = String(body[k] ?? "").trim(), name = v.replace(/^@/, "");
    if (!v) { out[k] = null; continue; }
    out[k] = /^[\w.-]{1,60}$/.test(name) && !name.includes(".com") ? `https://www.${host}/${k === "tiktok" ? "@" : ""}${name}` : siteAddress(v); // "@name" or a full link
    if (!out[k] || !new RegExp(`(^|\\.)${host.replace(".", "\\.")}$`).test(new URL(out[k]).hostname)) throw new Error(`That is not a ${k} link or @name`);
  }
  if ("stage" in body) { if (!STAGES.includes(body.stage)) throw new Error("Unknown stage"); out.stage = body.stage; }
  if ("legal" in body) { out.legal = body.legal || null; if (out.legal && !LEGAL.includes(out.legal)) throw new Error("Unknown company type"); }
  for (const k of ["price", "monthly"]) if (k in body) {
    out[k] = body[k] === "" || body[k] == null ? null : Number(body[k]);
    if (out[k] !== null && !(out[k] >= 0 && out[k] < 1e7)) throw new Error("A fee must be a number");
  }
  if ("shops" in body) {
    out.shops = body.shops === "" || body.shops == null ? null : Number(body.shops);
    if (out.shops !== null && !(Number.isInteger(out.shops) && out.shops > 0 && out.shops < 1000)) throw new Error("Shops must be a whole number");
  }
  for (const k of ["follow_up", "contacted_on"]) if (k in body) {
    out[k] = body[k] || null;
    if (out[k] && !/^\d{4}-\d{2}-\d{2}$/.test(out[k])) throw new Error("That is not a date");
  }
  return out;
}

export async function crm(req, env, path) {
  if (!env.CRM_PASSWORD) return reply({ error: "CRM password is not set" }, 503);
  if (req.method !== "GET" && req.headers.get("origin") !== new URL(req.url).origin) return reply({ error: "Wrong origin" }, 403);
  let body = {};
  if (req.method !== "GET") {
    if (Number(req.headers.get("content-length") || 0) > 50000) return reply({ error: "Too large" }, 413);
    try { body = await req.json(); } catch { body = null; }
    if (!body || typeof body !== "object") return reply({ error: "Bad request" }, 400);
  }
  const cookie = (v, age) => ({ "Set-Cookie": `crm=${v}; Path=/api/crm; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });

  if (path === "/login" && req.method === "POST") {
    // shortcut: no lockout, because the password is long and random; add one if it is ever changed to a word.
    if (!same(await sign(env, String(body.password ?? "")), await sign(env, env.CRM_PASSWORD))) return reply({ error: "Wrong password" }, 401);
    const until = Date.now() + DAYS * 864e5;
    return reply({ ok: true }, 200, cookie(`${until}.${await sign(env, `crm:${until}`)}`, DAYS * 86400));
  }
  if (!(await signedIn(req, env))) return reply({ error: "Sign in" }, 401);
  if (path === "/logout" && req.method === "POST") return reply({ ok: true }, 200, cookie("", 0));

  if (path === "/leads" && req.method === "GET") return reply((await env.DB.prepare("select * from leads order by score is null, score, id").all()).results);

  const of = path.match(/^\/leads\/(\d+)\/history$/)?.[1];
  if (of && req.method === "GET") return reply((await env.DB.prepare("select at, field, old, new from lead_history where lead_id = ? order by id desc limit 200").bind(Number(of)).all()).results);

  const look = path.match(/^\/leads\/(\d+)\/google$/)?.[1];
  if (look && req.method === "GET") {
    const lead = await env.DB.prepare("select business, city, address, shops from leads where id = ?").bind(Number(look)).first();
    return lead ? reply(await google(env, lead)) : reply({ error: "Not found" }, 404);
  }

  const id = path.match(/^\/leads\/(\d+)$/)?.[1];
  if ((path === "/leads" && req.method === "POST") || (id && req.method === "PATCH")) {
    let f;
    try { f = cleanLead(body); if (!id && !f.business) throw new Error("The business needs a name"); } catch (e) { return reply({ error: e.message }, 400); }
    const cols = Object.keys(f); // names come from cleanLead, never from the request
    if (!cols.length) return reply({ error: "Nothing to save" }, 400);
    try {
      const row = id
        ? await env.DB.prepare(`update leads set ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = datetime('now') where id = ? returning *`).bind(...cols.map((c) => f[c]), Number(id)).first()
        : await env.DB.prepare(`insert into leads (${cols.join(", ")}) values (${cols.map(() => "?").join(", ")}) returning *`).bind(...cols.map((c) => f[c])).first();
      return row ? reply(row) : reply({ error: "Not found" }, 404);
    } catch (e) {
      if (/UNIQUE/i.test(e.message)) return reply({ error: "That website is already in the CRM" }, 409);
      throw e;
    }
  }
  return reply({ error: "Not found" }, 404);
}

/** A form on the website becomes a lead. If we already have that website, it adds to that lead and never overwrites what is there. */
export async function leadFromEnquiry(env, form, f) {
  const website = siteAddress(f.website_url), site = siteKey(website);
  const said = Object.entries(f).filter(([k, v]) => v && !["botcheck", "website_url", "email", "name", "phone"].includes(k)).map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`).join("\n");
  const note = `${new Date().toISOString().slice(0, 10)} came in through the website (${form})${said ? "\n" + said : ""}`;
  await env.DB.prepare(`insert into leads (site, business, website, contact, email, phone, notes, source) values (?, ?, ?, ?, ?, ?, ?, 'Website form')
    on conflict (site) do update set contact = coalesce(contact, excluded.contact), email = coalesce(email, excluded.email), phone = coalesce(phone, excluded.phone),
    source = 'Website form', notes = excluded.notes || case when notes = '' then '' else char(10) || char(10) || notes end, updated_at = datetime('now')`)
    .bind(site, f.business_name || site || f.name || f.email, website, f.name || null, f.email, f.phone || null, note).run();
}
