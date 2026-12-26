// Re-checks every website in the CRM and saves its score. Run from the project folder: npm run score
import { execSync } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
import { check, pool, booking, domain } from "./check-site.mjs";
const d1 = (args) => execSync(`npx wrangler d1 execute doticrosst --remote -y ${args}`, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } });
const read = d1(`--json --command "select id, business, website from leads where website is not null"`);
const leads = JSON.parse(read.slice(read.indexOf("[")))[0].results;
const q = (v) => (v == null || v === "" ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const own = leads.filter((l) => !booking(new URL(l.website).hostname)); // a page on Fresha is not their own website
const done = await pool(own, async (l) => { const x = await check(l.website); return { ...x, domain: x.score === 0 ? await domain(l.website) : null }; });
const sql = done.map((x) => `update leads set score = ${x.score ?? "null"}, why = ${q(x.why)}, domain = ${q(x.domain)}, platform = coalesce(${q(x.platform)}, platform), booking = coalesce(booking, ${q(x.booking)}), ${["instagram", "facebook", "tiktok"].map((k) => `${k} = coalesce(${k}, ${q(x[k])})`).join(", ")}, checked_on = date('now') where id = ${Number(x.id)};`);
if (process.argv.includes("--dry")) { for (const x of done.sort((a, b) => (a.score ?? 99) - (b.score ?? 99))) console.log([x.score, x.platform, x.business, x.website, x.booking, x.why, x.domain, x.instagram, x.facebook, x.tiktok].join(" | ")); process.exit(); }
writeFileSync(".score.sql", sql.join("\n")); try { d1("--file .score.sql"); } finally { rmSync(".score.sql"); }
console.log(`${done.length} websites scored`);
