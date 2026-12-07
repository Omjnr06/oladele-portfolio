import { cache } from "react";
import { headers } from "next/headers";
import { accountsOn } from "./access";
import { getAuth } from "./auth";

export const getSession = cache(async () => {
  if (!accountsOn()) return null;
  // Read headers outside the try: it's how Next knows the page is per-request. Swallowing that
  // signal would pre-render owner-only pages as "not found" at build time.
  const h = await headers();
  try {
    return await getAuth().api.getSession({ headers: h });
  } catch (e) {
    console.error("[grind] session lookup failed:", e?.message);
    return null;
  }
});

export async function getUser() {
  const s = await getSession();
  if (!s?.user) return null;
  const { id, email, name, role } = s.user;
  return { id, email, name, role: role === "owner" ? "owner" : "user" };
}
