import { toNextJsHandler } from "better-auth/next-js";
import { accountsOn } from "@/lib/grind/access";
import { getAuth } from "@/lib/grind/auth";

const notFound = () => new Response("Not found", { status: 404 });

export const GET = (req) => (accountsOn() ? toNextJsHandler(getAuth()).GET(req) : notFound());
export const POST = (req) => (accountsOn() ? toNextJsHandler(getAuth()).POST(req) : notFound());
