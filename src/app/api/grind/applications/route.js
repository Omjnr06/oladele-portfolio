import { api } from "@/lib/grind/data/api";
import { deps } from "@/lib/grind/data/deps";
import { makeRoute } from "@/lib/grind/data/http";

export const dynamic = "force-dynamic";

export const GET = makeRoute(deps, api.listApplications);
export const POST = makeRoute(deps, api.addApplication);
