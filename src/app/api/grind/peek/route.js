import { api } from "@/lib/grind/data/api";
import { deps } from "@/lib/grind/data/deps";
import { makeRoute } from "@/lib/grind/data/http";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

// Reads a pasted job link for the Log application form. Signed-in only; no database.
export const POST = makeRoute(deps, (ctx) => api.peekLink(ctx), { db: false });
