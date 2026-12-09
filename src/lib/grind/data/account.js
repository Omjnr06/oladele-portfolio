import { HttpError } from "./tx.js";

/**
 * Delete the signed-in person's account and everything in it. Every Grind table references "user"
 * with on delete cascade (grind-backend 0002-0004): sessions, sign-in accounts, settings,
 * applications and their history all go in this one statement.
 * Returns how many applications went with it, for the confirmation message.
 */
export async function remove(tx, user) {
  if (user.role === "owner") {
    throw new HttpError(403, "OWNER", "The owner account can't be deleted from the site.");
  }
  const { rows: [{ n }] } = await tx.query("select count(*)::int as n from applications where user_id = $1", [tx.userId]);
  const { rowCount } = await tx.query(`delete from "user" where id = $1`, [tx.userId]);
  if (!rowCount) throw new HttpError(404, "NOT_FOUND", "That account no longer exists.");
  return { applications: n };
}

// Better Auth's cookies (prefix "grind"), plain in dev and __Secure- in production. The session row
// is gone already; clearing these also drops the 5-minute session cache, so the page can't keep
// greeting someone who no longer exists.
const COOKIES = ["session_token", "session_data", "dont_remember"];
export function clearSessionCookies(headers) {
  for (const name of COOKIES) {
    headers.append("set-cookie", `grind.${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
    headers.append("set-cookie", `__Secure-grind.${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
  }
  return headers;
}
