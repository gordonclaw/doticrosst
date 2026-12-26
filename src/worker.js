import { siteAddress } from "./lib/siteAddress.js";

// Every request reaches this first: http and www go to https://doticrosst.com (path and query kept),
// POST /api/enquiry saves a form to D1, the rest is ./dist.
const FORMS = new Set(["contact", "website-scoping", "site-check"]);

async function enquiry(req, env) {
  if (Number(req.headers.get("content-length") || 0) > 20000) return new Response("Too large", { status: 413 });
  let body;
  try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  if (!body || typeof body !== "object" || !FORMS.has(body.form)) return new Response("Bad request", { status: 400 });
  const f = body.fields && typeof body.fields === "object" ? body.fields : {};
  if (f.botcheck) return Response.json({ ok: true }); // the honeypot: say yes, keep nothing
  const clean = Object.fromEntries(Object.entries(f).filter(([k, v]) => typeof v === "string" && k.length < 40).map(([k, v]) => [k, v.slice(0, 4000)]));
  if (!clean.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) return new Response("Email needed", { status: 400 });
  if (body.form === "site-check") {
    clean.website_url = siteAddress(clean.website_url);
    if (!clean.website_url) return new Response("Website address needed", { status: 400 });
  }
  await env.DB.prepare("insert into enquiries (form, name, email, fields) values (?, ?, ?, ?)")
    .bind(body.form, clean.name ?? null, clean.email, JSON.stringify(clean)).run();
  return Response.json({ ok: true });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.hostname === "www.doticrosst.com" || (url.protocol === "http:" && url.hostname === "doticrosst.com")) {
      url.protocol = "https:"; url.hostname = "doticrosst.com";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/enquiry") return req.method === "POST" ? enquiry(req, env) : new Response("Method not allowed", { status: 405 });
    return env.ASSETS.fetch(req);
  },
};
