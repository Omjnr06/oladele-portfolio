import { NextResponse } from "next/server";
import { getFeed } from "../../../grind/lib/feed";
import { getUser } from "@/lib/grind/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const [feed, user] = await Promise.all([getFeed(), getUser()]);
  return NextResponse.json({ ...feed, owner: user?.role === "owner", signedIn: !!user }, { headers: { "Cache-Control": "private, no-store" } });
}
