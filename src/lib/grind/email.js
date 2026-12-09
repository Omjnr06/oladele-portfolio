import { createHash } from "node:crypto";
import { pool } from "./db";
import { NAME } from "./brand";

const WINDOW_MS = 15 * 60_000;
const MAX_PER_WINDOW = 3;

export async function emailAllowance(email) {
  const key = `grind-email:${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}`;
  const now = Date.now();
  const { rows } = await pool.query(
    `insert into "rateLimit" (id, key, count, "lastRequest") values ($1, $1, 1, $2)
     on conflict (key) do update set
       count = case when "rateLimit"."lastRequest" < $3 then 1 else "rateLimit".count + 1 end,
       "lastRequest" = case when "rateLimit"."lastRequest" < $3 then $2 else "rateLimit"."lastRequest" end
     returning count`,
    [key, now, now - WINDOW_MS],
  );
  return rows[0].count <= MAX_PER_WINDOW;
}

const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function sendSignInEmail(to, url) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    console.log(`[grind] sign-in link for ${to}: ${url}`);
    return;
  }
  const text = `Sign in to ${NAME}:\n\n${url}\n\nThis link works once and expires in 5 minutes.\nIf you didn't ask for it, ignore this email; nothing happens without the link.`;
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#f6f7f9;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0b0b0c">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e3e6ea;border-radius:8px;padding:32px">
<p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#0e7490">// grind</p>
<h1 style="margin:0 0 16px;font:600 22px/1.2 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:-.01em">Your sign-in link</h1>
<p style="margin:0 0 24px;font:15px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#3d4450">Works once, expires in 5 minutes.</p>
<a href="${escape(url)}" style="display:inline-block;background:#0b0b0c;color:#ffffff;text-decoration:none;font-size:14px;padding:12px 20px;border-radius:6px">Sign in to ${NAME}</a>
<p style="margin:24px 0 0;font:13px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#6b7280">Didn't ask for this? Ignore it; nothing happens without the link.</p>
</div></body></html>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.RESEND_FROM || `${NAME} <login@mail.magbadelojr.com>`, to: [to], subject: `Your ${NAME} sign-in link`, text, html }),
  });
  if (!res.ok) throw new Error(`Resend HTTP ${res.status}`);
}
