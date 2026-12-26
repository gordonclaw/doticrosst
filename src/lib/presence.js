// How alive a business looks from what we have found ourselves, 0 to 10. Nothing from Google is in here: its rules do not allow keeping it.
export function presence(l) {
  const parts = [
    [l.shops >= 3 ? 4 : l.shops === 2 ? 3 : 0, `${l.shops} shops`],
    [l.booking ? 2 : 0, `books with ${l.booking}`],
    [l.instagram ? 1 : 0, "Instagram"],
    [l.facebook ? 1 : 0, "Facebook"],
    [l.tiktok ? 1 : 0, "TikTok"],
    [l.score > 0 ? 1 : 0, "working website"],
  ].filter(([n]) => n);
  return { score: parts.reduce((sum, [n]) => sum + n, 0), why: parts.map(([, text]) => text).join(", ") || "nothing found yet" };
}

/** Best leads first: a lively business with a poor website. No website of its own counts as 0; one we could not check sits in the middle. */
export const gap = (l) => presence(l).score - (l.score ?? (l.platform === "no own website" ? 0 : 5));
