// Every blog post, newest first. The worker hides a post everywhere until its date (UK time).
export const posts = [
  { slug: "sussex-solar-panel-websites", date: "2027-01-07", title: "Solar panel installer websites in Sussex, checked", text: "We went through 54 of them. Most name the quality scheme buyers are told to look for, but 12 don't, and hardly any show a price." },
  { slug: "bath-builder-websites", date: "2027-01-06", title: "Builder websites in Bath, checked", text: "We went through 56 builders, stonemasons and roofers. Nearly all show off their work. Most don't show a company number, and three aren't secure." },
  { slug: "yorkshire-chimney-sweep-websites", date: "2027-01-05", title: "Chimney sweep websites in Yorkshire, checked", text: "We went through 37 of them. Good on certificates and trade bodies, but three in four show no price on the front page and three aren't secure." },
  { slug: "brighton-builder-websites", date: "2027-01-04", title: "Builder websites in Brighton, checked", text: "We went through 76 of them. Two in three never mention insurance, and one tells Google it does paddleboarding holidays." },
  { slug: "manchester-plumber-websites", date: "2027-01-03", title: "Plumber websites in Manchester, checked", text: "We went through 72 of them. Thirteen never mention Gas Safe, two aren't secure, and one has a call button that dials a made-up number." },
  { slug: "liverpool-electrician-websites", date: "2027-01-02", title: "Electrician websites in Liverpool, checked", text: "We went through 63 of them. Two in three don't show a company number, hardly any mention a price, and two aren't secure." },
  { slug: "leeds-dentist-websites", date: "2027-01-02", title: "Dentist websites in Leeds, checked", text: "We went through 81 of them. Good on phones and prices, but many leave out details the regulator asks for, and two old addresses are now gambling sites." },
  { slug: "midlands-solicitor-websites", date: "2027-01-02", title: "Solicitor websites in the Midlands, checked", text: "We went through 99 firms. Nearly one in four has no regulator's badge on the front page, and one old address is now a gambling site. How to check your own." },
  { slug: "edinburgh-hair-salon-websites", date: "2026-12-27", title: "Edinburgh hair salon websites, checked", text: "We went through 84 of them. Thirteen don't open at all. Here is what the rest get wrong, what they do well, and how to check your own." },
];
export const longDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const ukToday = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Europe/London" });
export const notYet = (today = ukToday()) => posts.filter((x) => x.date > today);
export const dropFromSitemap = (xml, hidden) => xml.replace(/<url>.*?<\/url>/gs, (u) => (hidden.some((x) => u.includes(x.slug)) ? "" : u));
