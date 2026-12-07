// Signs a browser in without email or Google: writes a person and a session straight into the test
// database, then sets the same signed cookie Better Auth would (HMAC-SHA256 of the token).
// Test database only (TEST_ADMIN_URL, the CI data job). Never point this at Neon.
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { TEST_AUTH_SECRET } from "../auth-secret.mjs";

export const ready = !!process.env.TEST_ADMIN_URL && !!process.env.GRIND_DATABASE_URL;
export const skipReason = "needs TEST_ADMIN_URL and GRIND_DATABASE_URL (the CI data job; see tests/data/README.md)";

let pool;
export const db = () => (pool ??= new pg.Pool({ connectionString: process.env.TEST_ADMIN_URL, max: 2 }));

export async function signIn(context, { name = "Ada Lovelace", email, role = "user" } = {}) {
  const id = `e2e-${randomUUID()}`;
  const token = randomBytes(24).toString("hex");
  const mail = email || `${id}@example.test`;
  await db().query(
    `insert into "user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt") values ($1, $2, $3, true, $4, now(), now())`,
    [id, name, mail, role],
  );
  await db().query(
    `insert into "session" (id, token, "userId", "expiresAt", "createdAt", "updatedAt") values ($1, $2, $3, now() + interval '1 day', now(), now())`,
    [randomUUID(), token, id],
  );
  const sig = createHmac("sha256", TEST_AUTH_SECRET).update(token).digest("base64");
  // `next start` runs in production mode, where Better Auth uses the __Secure- cookie name
  // (Chrome accepts Secure cookies on http://localhost).
  await context.addCookies([{ name: "__Secure-grind.session_token", value: encodeURIComponent(`${token}.${sig}`), domain: "localhost", path: "/", httpOnly: true, secure: true, sameSite: "Lax" }]);
  return { id, email: mail };
}

export async function removeUser(id) {
  await db().query(`delete from "user" where id = $1`, [id]);
}

export async function closeDb() {
  await pool?.end();
  pool = undefined;
}
