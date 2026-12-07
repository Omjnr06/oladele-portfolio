// How Grind addresses the signed-in person. Only ever shown to that person.

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const clean = (s) => (s || "").normalize("NFC").replace(/[^\p{L}\p{N}'’-]/gu, "");

/** "Oladele Magbadelo" -> "Oladele"; email-only accounts: "oj.magbadelo@x" -> "Oj". */
export function firstName(account) {
  const fromName = clean((account?.name || "").trim().split(/\s+/)[0]);
  if (fromName) return fromName.slice(0, 24);
  const local = (account?.email || "").split("@")[0].split(/[._+-]/)[0];
  const fromEmail = clean(local);
  return fromEmail ? cap(fromEmail).slice(0, 24) : "there";
}

/** Two letters for the account chip. */
export function initials(account) {
  const parts = (account?.name || "").trim().split(/\s+/).map(clean).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts.at(-1)[0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const local = clean((account?.email || "").split("@")[0]);
  return (local.slice(0, 2) || "?").toUpperCase();
}

/** "oj.magbadelo@gmail.com" -> "o•••@gmail.com", for the account popover (screenshots stay private). */
export function maskEmail(email) {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return "";
  return `${local.slice(0, 1)}•••@${domain}`;
}
