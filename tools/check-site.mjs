// Scores one website 0 to 10 (Craig's scale, 26 Dec 2026): 0 = not working, 1 = poor or not touched since 2020, 10 = updated this year and current.
// score null = could not tell (it blocks automated visits). Reads the public homepage and sitemap only.
const BOOKING = /kitomba|resurva|beuapp|barespace|shortcutssoftware|\.as\.me|book\.app|fresha|shedul\.com|treatwell|booksy|phorest|nearcut|gettimely|setmore|acuityscheduling|calendly|salonized|getslick|isalonsoftware|s-iq\.co|floomly|simplybook|squareup\.com\/(?:appointments|book)|book\.squareup|ovatu|vagaro|mindbody|salonlite|premiersoftware|salon-iris|bookwhen|appointedd/gi;
const NAMES = { "shedul.com": "Fresha", "s-iq.co": "Salon IQ", gettimely: "Timely", acuityscheduling: "Acuity", ".as.me": "Acuity", "book.app": "Ovatu", getslick: "Slick", beuapp: "beU", shortcutssoftware: "Shortcuts" };
/** Booking systems a business uses now: each one is a chance to offer apptmint.co.uk as well. */
export const booking = (text) => [...new Set((text.match(BOOKING) || []).map((x) => { x = x.toLowerCase(); return NAMES[x] ?? (x.includes("squareup") ? "Square" : x[0].toUpperCase() + x.slice(1)); }))].join("+");

const NOT_BOOKING = /facebook|instagram|google|goo\.gl|twitter|tiktok|youtube|whatsapp|wa\.me|linkedin|pinterest|wordpress|wixstatic|parastorage|gstatic|cloudflare|jsdelivr|cookie|trustpilot|addthis|dropletthemes|^shop\./i;
const attrs = (html) => (html.match(/(?:href|src|action|data-[a-z-]+)=["'][^"']*["']/gi) || []).join(" ");
/** The "book" links on a page: the known systems by name, any other outside system by its web address, and their own booking pages to look at next. */
export function bookLinks(html, base) {
  const home = new URL(base).hostname.replace(/^www\./, ""), out = new Set(), inside = new Set();
  for (const m of html.matchAll(/<(a|iframe)\b[^>]*?(?:href|src)=["']([^"']+)["'][^>]*>((?:(?!<\/a>)[\s\S]){0,300})/gi)) {
    const words = m[3].replace(/<[^>]+>/g, " ");
    if (!/\bbook|appointment|reserv/i.test(m[2].replace(/^https?:\/\/[^/]*/i, (h) => h.replace(/bookshop/i, ""))) && !(m[1].toLowerCase() === "a" && /\bbook(ing)?\b|appointment/i.test(words))) continue;
    let u; try { u = new URL(m[2].replaceAll("&amp;", "&"), base); } catch { continue; }
    if (!/^https?:/.test(u.protocol) || NOT_BOOKING.test(u.hostname)) continue;
    const host = u.hostname.replace(/^www\./, "");
    if (host === home) { if (u.pathname !== "/" && !/\.(jpg|png|webp|pdf|css|js)$/i.test(u.pathname)) inside.add(u.origin + u.pathname); } else out.add(host);
  }
  return { outside: [...out], inside: [...inside] };
}
const named = (host) => (/tinyurl|bit\.ly|linktr/.test(host ?? "") ? "Yes, not identified" : host);
async function findBooking(html, base) {
  const known = booking(attrs(html)); if (known) return known;
  const links = bookLinks(html, base); if (links.outside.length) return named(links.outside[0]);
  for (const page of links.inside.slice(0, 2)) {
    try {
      const { r, text } = await get(page, 12000); if (!r.ok) continue;
      const found = booking(attrs(text)) || named(bookLinks(text, page).outside[0]); if (found) return found;
    } catch { /* that page did not answer */ }
  }
  return "";
}

/** Their own social pages, from the links on their homepage (not share buttons or single posts). */
export function socials(html) {
  const find = (re) => html.replaceAll("\\/", "/").match(re)?.[0].replace(/^(https?:)?\/\//i, "https://") ?? null;
  return {
    instagram: find(/(?:https?:)?\/\/(?:www\.)?instagram\.com\/(?!p\/|reel|explore|accounts|embed|static)[\w.]{2,40}/i),
    facebook: find(/(?:https?:)?\/\/(?:[\w-]{1,10}\.)?facebook\.com\/(?!sharer|share|plugins|tr\b|dialog|v\d|\d{4}\/)(?:profile\.php\?id=\d{5,20}|(?:pages|p|people)\/[\w%.-]{2,100}(?:\/\d{5,20})?|[\w.-]{2,80})/i),
    tiktok: find(/(?:https?:)?\/\/(?:www\.)?tiktok\.com\/@[\w.]{2,40}/i),
  };
}

const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36", Accept: "text/html,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-GB,en" };
const get = async (url, ms = 20000) => { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); return { r, text: (await r.text()).slice(0, 3_000_000) }; };

/** Newest year a page changed, from the sitemap most sites publish for Google. */
async function sitemapYear(origin) {
  try {
    let { r, text } = await get(origin + "/sitemap.xml", 10000);
    if (!r.ok) return null;
    const child = [...text.matchAll(/<loc>\s*([^<]*(?:page|post)[^<]*\.xml[^<]*?)\s*<\/loc>/gi)].map((m) => m[1].replaceAll("&amp;", "&"));
    if (/<sitemapindex/i.test(text) && child.length) text = (await Promise.all(child.slice(0, 3).filter((u) => new URL(u).hostname.replace(/^www\./, "") === new URL(origin).hostname.replace(/^www\./, "")).map((u) => get(u, 10000).then((x) => x.text, () => "")))).join("") || text;
    const years = [...text.matchAll(/<lastmod>\s*(\d{4})/gi)].map((m) => +m[1]);
    return years.length ? Math.max(...years) : null;
  } catch { return null; }
}

export function scoreSite({ edited, copyright, phone, https, wp, secs, now = new Date().getFullYear() }) {
  const year = edited ?? copyright, why = [];
  let score = 5;
  if (year) score = year <= 2020 ? 1 : ({ 0: 10, 1: 8, 2: 6, 3: 4, 4: 3 }[now - year] ?? 2);
  why.push(edited ? `last updated ${edited}` : copyright ? `copyright ${copyright}` : "no date found");
  if (!phone) { score -= 3; why.push("not built for phones"); }
  if (!https) { score -= 2; why.push("not secure (no https)"); }
  if (wp && parseFloat(wp) < 6.5) { score -= 2; why.push(`old WordPress ${wp}`); }
  if (secs > 4) { score -= 1; why.push(`slow, ${secs.toFixed(0)} seconds to answer`); }
  return { score: Math.max(1, score), why: why.join(", ") };
}

export async function check(url) {
  const t0 = Date.now(), bare = new URL(url), alt = new URL(url);
  alt.hostname = bare.hostname.startsWith("www.") ? bare.hostname.slice(4) : "www." + bare.hostname;
  let got, err;
  for (const u of [url, url, alt.href]) { try { got = await get(u); break; } catch (e) { err = e.cause?.code || e.name; } } // a second try, then with or without www
  if (!got && err === "EAI_AGAIN") return { score: null, why: "Could not be checked just now" };
  if (!got) return /CERT|SSL|TLS|VERIFY/i.test(err) ? { score: 0, why: "Browser security warning: its certificate is broken" } : { score: 0, why: `Not working: the site does not answer (${err})` };
  const { r, text: html } = got, secs = (Date.now() - t0) / 1000;
  if ([401, 403, 429, 503].includes(r.status) || /cf-challenge|Just a moment\.\.\./.test(html)) return { score: null, why: "Blocks automatic checks: look by hand" };
  if (!r.ok) return { score: 0, why: `Not working: error ${r.status}` };
  const words = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (/^.{0,300}(Fatal error|Parse error|Error establishing a database connection)/i.test(words)) return { score: 0, platform: /wp-/.test(html) ? "WordPress" : undefined, why: "Not working: visitors see an error page" };
  if (words.length < 1500 && /domain (is|may be) for sale|parked|account (has been )?suspended|coming soon|under construction|\/lander/i.test(words + html.slice(0, 2000))) return { score: 0, why: "Not working: parked, suspended or coming soon" };
  const platform = /wp-content|wp-includes/.test(html) ? "WordPress" : /wixstatic|wix\.com/.test(html) ? "Wix" : /squarespace/i.test(html) ? "Squarespace" : /shopify/i.test(html) ? "Shopify" : "other";
  const now = new Date().getFullYear();
  const years = [...words.replace(/&copy;|&#169;/g, "©").matchAll(/(?:©|copyright)[^0-9]{0,40}((?:19|20)\d\d)(?:\s*[-–]\s*((?:19|20)\d\d))?/gi)].map((m) => +(m[2] || m[1])).filter((y) => y <= now);
  return {
    platform, ...socials(html), booking: await findBooking(html, r.url),
    ...scoreSite({ edited: await sitemapYear(new URL(r.url).origin), copyright: years.length ? Math.max(...years) : null, phone: /name=["']?viewport/i.test(html), https: r.url.startsWith("https:"), wp: html.match(/content="WordPress (\d+\.\d+)/)?.[1], secs }),
  };
}

/** The part of a host name someone registers: www.shop.co.uk is shop.co.uk. Null for a page on somebody else's domain. */
export function registered(host) {
  if (/(^|\.)(github\.io|wixsite\.com|wordpress\.com|weebly\.com|business\.site|netlify\.app|uk\.com)$/.test(host)) return null;
  return host.split(".").slice(/\.(co|org|me|ltd|plc|net)\.uk$/.test(host) ? -3 : -2).join(".");
}

let registries, turn = Promise.resolve();
/** Asks the registry itself: "lapsed" when nobody holds the name, the day it runs out, or null when it cannot be told. */
export const domain = (url) => (turn = turn.then(() => ask(url))); // one at a time: registries refuse a rush
async function ask(url) {
  const name = registered(new URL(url).hostname);
  if (!name) return null;
  try {
    registries ??= fetch("https://data.iana.org/rdap/dns.json", { signal: AbortSignal.timeout(15000) }).then((r) => r.json());
    const base = (await registries).services.find(([tlds]) => tlds.includes(name.split(".").pop()))?.[1][0];
    if (!base) return null;
    let r;
    for (const wait of [0, 1500, 4000]) {
      await new Promise((go) => setTimeout(go, wait));
      r = await fetch(`${base}domain/${name}`, { signal: AbortSignal.timeout(15000) });
      if (r.ok || r.status === 404) break;
    }
    if (r.status === 404) return "lapsed";
    return r.ok ? (await r.json()).events?.find((e) => e.eventAction === "expiration")?.eventDate.slice(0, 10) ?? null : null;
  } catch { return null; }
}

/** Runs fn over items, a dozen at a time. */
export async function pool(items, fn, n = 12) {
  const todo = [...items], out = [];
  await Promise.all(Array.from({ length: n }, async () => { while (todo.length) { const x = todo.shift(); out.push({ ...x, ...(await fn(x)) }); } }));
  return out;
}
