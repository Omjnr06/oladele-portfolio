import { getUser } from "@/lib/grind/session";

// The owner is whoever is signed in with the `owner` role (OWNER_EMAIL). The old ?key= unlock is gone.
export async function isOwner() {
  const user = await getUser();
  return user?.role === "owner";
}
