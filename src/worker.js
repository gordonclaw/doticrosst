import { siteAddress } from "./lib/siteAddress.js";
import { notYet, dropFromSitemap } from "./lib/posts.js";
import { crm, leadFromEnquiry } from "./crm.js";

// Every request reaches this first: http and www go to https://doticrosst.com (path and query kept),
// POST /api/enquiry saves a form to D1, the rest is ./dist.
const FORMS = new Set(["contact", "website-scoping", "site-check"]);

// Tells Craig a lead has arrived. Reply goes straight to the customer. The lead is already saved, so a failed email only gets logged.
async function notify(env, form, clean) {
  const lines = Object.entries(clean).filter(([k, v]) => v && k !== "botcheck").map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`);
  try {
    await env.LEADS.send({
      from: { email: "leads@notify.doticrosst.com", name: "doticrosst website" },
      to: "hello@doticrosst.com",
      replyTo: clean.email,
      subject: form === "site-check" ? `New lead: ${clean.website_url ? new URL(clean.website_url).hostname : clean.business_name.replace(/\s+/g, " ").slice(0, 100)}` : `New enquiry (${form})`,
      text: lines.join("\n"),
    });
  } catch (e) { console.error("lead email failed", e?.code, e?.message); }
}

async function enquiry(req, env, ctx) {
  if (Number(req.headers.get("content-length") || 0) > 20000) return new Response("Too large", { status: 413 });
  let body;
  try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  if (!body || typeof body !== "object" || !FORMS.has(body.form)) return new Response("Bad request", { status: 400 });
  const f = body.fields && typeof body.fields === "object" ? body.fields : {};
  if (f.botcheck) return Response.json({ ok: true }); // the honeypot: say yes, keep nothing
  const clean = Object.fromEntries(Object.entries(f).filter(([k, v]) => typeof v === "string" && k.length < 40).map(([k, v]) => [k, v.slice(0, 4000)]));
  if (!clean.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) return new Response("Email needed", { status: 400 });
  if (body.form === "site-check") {
    // One box takes either a website or a business name. Pages opened before 1 Jan 2027 still send website_url.
    const said = (clean.business ?? clean.website_url ?? "").trim(), site = siteAddress(said);
    delete clean.business; delete clean.website_url;
    if (site) clean.website_url = site;
    else if (said.length > 1) clean.business_name = said;
    else return new Response("Business name or website needed", { status: 400 });
  }
  await env.DB.prepare("insert into enquiries (form, name, email, fields) values (?, ?, ?, ?)")
    .bind(body.form, clean.name ?? null, clean.email, JSON.stringify(clean)).run();
  // The enquiry above is already safe, so a CRM problem is logged and never shown to the customer.
  try { await leadFromEnquiry(env, body.form, clean); } catch (e) { console.error("lead not added to CRM", e?.message); }
  ctx.waitUntil(notify(env, body.form, clean));
  return Response.json({ ok: true });
}

// A post dated in the future is a 404, and every link to it is taken out. It appears by itself on its date.
async function pages(req, env, url) {
  const hidden = notYet();
  if (!hidden.length) return env.ASSETS.fetch(req);
  if (hidden.some((x) => url.pathname.includes(x.slug))) return env.ASSETS.fetch(new Request(new URL("/not-published", url)));
  const res = await env.ASSETS.fetch(req), type = res.headers.get("content-type") ?? "";
  if (!/html|xml/.test(type) || !res.body) return res;
  const out = new Response(res.body, res);
  out.headers.delete("etag"); // the same file reads differently tomorrow
  if (type.includes("xml")) return new Response(dropFromSitemap(await out.text(), hidden), out);
  const dates = new Set(hidden.map((x) => x.date));
  return new HTMLRewriter().on("[data-from]", { element(e) { if (dates.has(e.getAttribute("data-from"))) e.remove(); } }).transform(out);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.hostname === "www.doticrosst.com" || (url.protocol === "http:" && url.hostname === "doticrosst.com")) {
      url.protocol = "https:"; url.hostname = "doticrosst.com";
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === "/api/enquiry") return req.method === "POST" ? enquiry(req, env, ctx) : new Response("Method not allowed", { status: 405 });
    if (url.pathname.startsWith("/api/crm/")) return crm(req, env, url.pathname.slice(8));
    return pages(req, env, url);
  },
};
