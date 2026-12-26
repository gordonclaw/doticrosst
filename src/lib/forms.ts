/** Saves a form to the site's own database (src/worker.js); throws when it did not save. */
export async function sendForm(form: "contact" | "website-scoping" | "site-check", fields: Record<string, string>): Promise<void> {
  const r = await fetch("/api/enquiry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ form, fields }),
  });
  if (!r.ok) throw new Error(`Send failed (${r.status})`);
}
