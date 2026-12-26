// Looks a business up on Google Maps and passes the answer straight to the screen. Google's terms do not allow storing it, so nothing here is saved.
const LIMIT = 950; // a month. Google's free allowance is 1,000, so this can never cost anything.
const FIELDS = ["displayName", "formattedAddress", "rating", "userRatingCount", "businessStatus", "nationalPhoneNumber", "googleMapsUri", "websiteUri", "reviews.publishTime"].map((f) => "places." + f).join(",");
const plain = (s) => s.toLowerCase().normalize("NFD").replace(/&/g, "and").replace(/\b(the|hair|hairdressers?|hairdressing|barbers?|barbershop|salon|studio|beauty|ltd)\b/g, "").replace(/[^a-z0-9]/g, "") || s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function readPlaces(places, business) {
  const want = plain(business), named = places.filter((p) => p.displayName?.text), same = named.filter((p) => plain(p.displayName.text).startsWith(want));
  return (same.length ? same : named.slice(0, 1)).map((p) => ({
    unsure: !same.length, // Google's best guess under another name: a person must check it
    name: p.displayName.text, address: p.formattedAddress ?? "", rating: p.rating ?? null, reviews: p.userRatingCount ?? 0, status: p.businessStatus ?? "",
    phone: p.nationalPhoneNumber ?? "", link: p.googleMapsUri ?? "", website: p.websiteUri ?? "",
    newest: (p.reviews ?? []).map((r) => r.publishTime).filter(Boolean).sort().pop()?.slice(0, 10) ?? null, // newest of the five Google sends
  }));
}

export async function google(env, lead) {
  if (!env.GOOGLE_PLACES_KEY) return { off: true };
  const month = new Date().toISOString().slice(0, 7);
  const { n } = await env.DB.prepare("insert into google_lookups (month, n) values (?, 1) on conflict (month) do update set n = n + 1 returning n").bind(month).first();
  if (n > LIMIT) return { error: "This month's free Google lookups are used up" };
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": env.GOOGLE_PLACES_KEY, "X-Goog-FieldMask": FIELDS },
    body: JSON.stringify({ textQuery: [lead.business, lead.shops > 1 ? lead.city : lead.address || lead.city].filter(Boolean).join(" "), regionCode: "GB", languageCode: "en-GB" }),
  }).catch(() => null);
  if (!r?.ok) { console.error("google places", r?.status, (await r?.text())?.slice(0, 300)); return { error: "Google did not answer" }; }
  return { places: readPlaces((await r.json()).places ?? [], lead.business) };
}
