import { api } from "@/lib/grind/data/api";
import { deps } from "@/lib/grind/data/deps";
import { makeRoute } from "@/lib/grind/data/http";

export const dynamic = "force-dynamic";

export const GET = makeRoute(deps, api.getSettings);
export const PUT = makeRoute(deps, api.saveSettings);
