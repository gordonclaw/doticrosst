/** "mysite.co.uk" or a full link -> a clean http(s) address, or null when it is not a public website. Used by the form and the Worker. */
export function siteAddress(text) {
  const t = String(text ?? "").trim().slice(0, 300);
  if (!t) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    const last = u.hostname.split(".").pop() ?? "";
    if (!u.hostname.includes(".") || !/^([a-z]{2,}|xn--[a-z0-9-]+)$/.test(last)) return null; // also refuses IP addresses
    return u.href;
  } catch { return null; }
}
