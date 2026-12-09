const list = (v) => (v || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export const accountsMode = () => {
  const m = (process.env.GRIND_ACCOUNTS || "off").trim().toLowerCase();
  return m === "beta" || m === "open" ? m : "off";
};

export const accountsOn = () => accountsMode() !== "off";

export const isOwnerEmail = (email) =>
  Boolean(email && process.env.OWNER_EMAIL) && email.trim().toLowerCase() === process.env.OWNER_EMAIL.trim().toLowerCase();

export function mayCreateAccount(email) {
  const mode = accountsMode();
  if (mode === "off" || !email) return false;
  if (mode === "open" || isOwnerEmail(email)) return true;
  return list(process.env.BETA_EMAILS).includes(email.trim().toLowerCase());
}

export function safeNext(next) {
  if (typeof next !== "string" || !next.startsWith("/grind") || next.startsWith("//") || /[\\\s]/.test(next)) return "/grind/board";
  return next;
}
