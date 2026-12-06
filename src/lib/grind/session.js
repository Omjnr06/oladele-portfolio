import { cache } from "react";
import { headers } from "next/headers";
import { accountsOn } from "./access";
import { getAuth } from "./auth";

export const getSession = cache(async () => {
  if (!accountsOn()) return null;
  try {
    return await getAuth().api.getSession({ headers: await headers() });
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
