// Finds small businesses with a tired website. node tools/find-tired.mjs <city: edinburgh|glasgow> <osm tag, e.g. shop=hairdresser>
// Business list: OpenStreetMap. Then each public homepage is scored 0 (broken) to 10 (current).
import { check, pool, booking } from "./check-site.mjs";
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

const sites = new Map(), bookingOnly = new Map();
for (const { tags: t } of osm.elements) {
  try {
    const raw = (t.website || t["contact:website"]).split(";")[0].trim();
    const u = new URL(/^https?:/i.test(raw) ? raw : "http://" + raw);
    if (booking(u.hostname)) bookingOnly.set(t.name, u.href);
    else if (!/facebook|instagram|linktr/.test(u.hostname)) sites.set(u.hostname.replace(/^www\./, ""), { name: t.name, url: u.origin + "/" });
  } catch { /* not a usable address */ }
}

const out = await pool(sites.values(), (s) => check(s.url));
out.sort((a, b) => (a.score ?? 99) - (b.score ?? 99));
console.log(`${city} ${tag}: ${osm.elements.length} listed with a site, ${out.length} own websites, ${out.filter((x) => x.platform === "WordPress").length} WordPress`);
for (const x of out) console.log([x.score, x.platform, x.booking ? "BOOKING: " + x.booking : "no booking link", x.name, x.url, x.why].join(" | "));
for (const [n, u] of bookingOnly) console.log(["-", "no own website", "BOOKING PAGE ONLY", n, u].join(" | "));
