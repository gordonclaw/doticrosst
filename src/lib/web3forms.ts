// Web3Forms access key for craig@doticrosst.com (public by design: it can only send to that inbox).
export const WEB3FORMS_KEY = "";

/** Sends a form to Craig's inbox; throws when it did not go. */
export async function sendForm(subject: string, fields: Record<string, string>): Promise<void> {
  if (!WEB3FORMS_KEY) throw new Error("Form key missing");
  const r = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject, from_name: "doticrosst.com", ...fields }),
  });
  const j = (await r.json().catch(() => ({}))) as { success?: boolean; message?: string };
  if (!r.ok || !j.success) throw new Error(j.message || `Send failed (${r.status})`);
}
