// Finds small businesses with a tired website. node tools/find-tired.mjs <city: edinburgh|glasgow> <osm tag, e.g. shop=hairdresser>
// Business list: OpenStreetMap. Then ONE ordinary visit to each public homepage; nothing is probed or logged in to.
const BOX = { edinburgh: "55.87,-3.40,56.00,-3.05", glasgow: "55.77,-4.45,55.95,-4.05" };
const [city = "edinburgh", tag = "shop=hairdresser"] = process.argv.slice(2);
if (!BOX[city] || !/^[a-z_]+=[a-z_]+$/.test(tag)) { console.error("usage: find-tired.mjs edinburgh|glasgow shop=hairdresser"); process.exit(1); }
const [k, v] = tag.split("=");
const q = `[out:json][timeout:40];(nwr["${k}"="${v}"]["website"](${BOX[city]});nwr["${k}"="${v}"]["contact:website"](${BOX[city]}););out tags;`;
let osm;
for (const host of ["https://overpass-api.de", "https://overpass.kumi.systems"]) {
  try {
    const r = await fetch(host + "/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }), headers: { "User-Agent": "small-business-site-check/1.0" }, signal: AbortSignal.timeout(45000) });
    if (r.ok) { osm = await r.json(); break; }
    console.error(host, r.status);
  } catch (e) { console.error(host, e.message); }
}
if (!osm) process.exit(1);

// Booking systems a business may be paying for: each one is a chance to offer apptmint.co.uk as well.
const BOOKING = /fresha|shedul\.com|treatwell|booksy|phorest|nearcut|gettimely|setmore|acuityscheduling|calendly|salonized|getslick|isalonsoftware|simplybook|squareup\.com\/(?:appointments|book)|book\.squareup|ovatu|vagaro|mindbody|salonlite|premiersoftware|salon-iris|bookwhen|appointedd/gi;
const booking = (text) => [...new Set((text.match(BOOKING) || []).map((x) => x.toLowerCase().replace(/^(squareup|book\.squareup).*/, "square").replace("shedul.com", "fresha")))].join("+");

const sites = new Map(), bookingOnly = new Map();
for (const { tags: t } of osm.elements) {
  try {
    const raw = (t.website || t["contact:website"]).split(";")[0].trim();
    const u = new URL(/^https?:/i.test(raw) ? raw : "http://" + raw);
    if (booking(u.hostname)) bookingOnly.set(t.name, u.href);
    else if (!/facebook|instagram|linktr/.test(u.hostname)) sites.set(u.hostname.replace(/^www\./, ""), { name: t.name, url: u.origin + "/" });
  } catch { /* not a usable address */ }
}

const year = new Date().getFullYear();
async function check({ name, url }) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36" } });
    const html = (await r.text()).slice(0, 3_000_000), secs = (Date.now() - t0) / 1000, why = [];
    const platform = /wp-content|wp-includes/.test(html) ? "WordPress" : /wixstatic|wix\.com/.test(html) ? "Wix" : /squarespace/i.test(html) ? "Squarespace" : /shopify/i.test(html) ? "Shopify" : "other";
    const wp = html.match(/content="WordPress (\d+\.\d+)/)?.[1];
    if (!r.ok) return { name, url, platform, score: -1, why: "HTTP " + r.status };
    if (wp && parseFloat(wp) < 6.5) why.push([3, `WordPress ${wp}`]);
    if (!/name=["']?viewport/i.test(html)) why.push([4, "not built for phones"]);
    if (!r.url.startsWith("https:")) why.push([3, "no https"]);
    const years = [...html.replace(/<[^>]+>/g, " ").matchAll(/(?:©|&copy;|&#169;|copyright)[^0-9]{0,40}((?:19|20)\d\d)(?:\s*[-–]\s*((?:19|20)\d\d))?/gi)].map((m) => +(m[2] || m[1]));
    const c = years.length ? Math.max(...years) : null;
    if (c && c < year - 1) why.push([Math.min(3, year - c - 1), `copyright ${c}`]);
    if (secs > 3) why.push([2, `${secs.toFixed(1)}s to answer`]);
    if (/jquery[^"']*(?:ver=|-)1\.\d+/i.test(html)) why.push([1, "jQuery 1.x"]);
    if (/js_composer|revslider|elementor|et_pb_/.test(html)) why.push([1, "page builder"]);
    if (!/<meta[^>]+name=["']description/i.test(html)) why.push([1, "no Google description"]);
    return { name, url: r.url, platform, booking: booking((html.match(/(?:href|src|action|data-[a-z-]+)=["'][^"']*["']/gi) || []).join(" ")), score: why.reduce((n, [s]) => n + s, 0), why: why.map(([, w]) => w).join(", ") };
  } catch (e) { return { name, url, platform: "?", score: -1, why: e.cause?.code || e.name }; }
}
const list = [...sites.values()], out = [];
await Promise.all(Array.from({ length: 12 }, async () => { while (list.length) out.push(await check(list.shift())); }));
out.sort((a, b) => b.score - a.score);
console.log(`${city} ${tag}: ${osm.elements.length} listed with a site, ${out.length} own websites, ${out.filter((x) => x.platform === "WordPress").length} WordPress`);
for (const x of out) console.log([x.score, x.platform, x.booking ? "BOOKING: " + x.booking : "no booking link", x.name, x.url, x.why].join(" | "));
for (const [n, u] of bookingOnly) console.log(["-", "no own website", "BOOKING PAGE ONLY", n, u].join(" | "));
