import { api } from "@/lib/grind/data/api";
import { deps } from "@/lib/grind/data/deps";
import { makeRoute } from "@/lib/grind/data/http";

export const dynamic = "force-dynamic";

export const PATCH = makeRoute(deps, api.updateApplication);
export const DELETE = makeRoute(deps, api.removeApplication);
