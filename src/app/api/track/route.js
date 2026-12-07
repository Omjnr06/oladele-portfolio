// The "Applied" button on Junior's ntfy alerts. The phone isn't signed in, so the link carries
// TRACK_SECRET instead; the role is saved to the owner's Grind account. Link format is fixed by the
// alert bots: POST /api/track?k=<secret>&c=<company>&r=<title>&loc=<location>&u=<url>&src=<source>
import { timingSafeEqual } from "node:crypto";
import { pool } from "@/lib/grind/db";
import * as applications from "@/lib/grind/data/applications";
import { newApplication, parse } from "@/lib/grind/data/schema";
import { withUser } from "@/lib/grind/data/tx";

export const dynamic = "force-dynamic";

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function secretOk(given) {
  const want = process.env.TRACK_SECRET;
  if (!want || typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function ownerId() {
  const { rows } = await pool.query(`select id from "user" where role = 'owner' limit 2`);
  return rows.length === 1 ? rows[0].id : null;
}

const clip = (s, n) => (s ? s.trim().slice(0, n) || null : null);

export async function POST(request) {
  const p = new URL(request.url).searchParams;
  if (!secretOk(p.get("k"))) return json(401, { error: "unauthorized" });
  const link = clip(p.get("u"), 2000);
  let app;
  try {
    app = parse(newApplication, {
      company: clip(p.get("c"), 200) || "",
      role: clip(p.get("r"), 300),
      location: clip(p.get("loc"), 300),
      link: link && /^https?:\/\//i.test(link) ? link : null,
      source: clip(p.get("src"), 100),
    });
  } catch {
    return json(400, { error: "missing or invalid company" });
  }
  try {
    const owner = await ownerId();
    if (!owner) return json(503, { error: "no owner account; sign in to Grind once" });
    const item = await withUser(pool, owner, (tx) => applications.add(tx, app));
    return json(200, { ok: true, id: item.id });
  } catch (e) {
    if (e?.code === "ALREADY_TRACKED") return json(200, { ok: true, already: true });
    console.error("[track] save failed:", e?.code || "", e?.message);
    return json(502, { error: "couldn't save" });
  }
}

export function GET() {
  return json(405, { error: "use POST" });
}
