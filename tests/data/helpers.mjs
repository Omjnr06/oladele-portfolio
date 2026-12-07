// Shared setup for the data-layer tests. Needs a Postgres built from grind-backend's migrations
// (see .github/workflows/ci.yml, or tests/data/README.md to run locally):
//   TEST_ADMIN_URL    superuser, used only to reset rows between tests
//   TEST_APP_URL      the restricted `app` login the website uses (row-level security applies)
//   TEST_SKIPRLS_URL  a login that skips row-level security, so only the `where user_id` lock holds
import pg from "pg";

export const URLS = {
  admin: process.env.TEST_ADMIN_URL,
  app: process.env.TEST_APP_URL,
  skiprls: process.env.TEST_SKIPRLS_URL,
};

export const ready = Object.values(URLS).every(Boolean);
export const skip = ready ? false : "set TEST_ADMIN_URL, TEST_APP_URL and TEST_SKIPRLS_URL (see tests/data/README.md)";

export const A = "user-a";
export const B = "user-b";

export const pool = (url) => new pg.Pool({ connectionString: url, max: 3 });

export async function reset(admin) {
  await admin.query(`truncate "user" cascade`);
  await admin.query(
    `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values
     ($1, 'A', 'a@example.test', true, now(), now()), ($2, 'B', 'b@example.test', true, now(), now())`,
    [A, B],
  );
}
