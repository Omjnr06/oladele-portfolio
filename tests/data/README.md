# Data-layer tests

`npm run test:data` checks the per-user data layer (`src/lib/grind/data`) against a real Postgres
built from grind-backend's migrations: per-person isolation (run as the real `app` login and as a
login that skips row-level security, so each lock is proven alone), the API routes' front door,
and that the URL/company keys match the engine's Python. CI runs it in the `data` job.

Locally (Docker):

```sh
docker run -d --rm --name grind-test-pg -e POSTGRES_PASSWORD=test -e POSTGRES_DB=grind_test -p 55432:5432 postgres:17
psql postgresql://postgres:test@localhost:55432/grind_test -f tests/data/setup.sql
(cd ../grind-backend && DATABASE_URL=postgresql://postgres:test@localhost:55432/grind_test python -m engine.db)
psql postgresql://postgres:test@localhost:55432/grind_test -f tests/data/grant-skiprls.sql

TEST_ADMIN_URL=postgresql://postgres:test@localhost:55432/grind_test \
TEST_APP_URL=postgresql://app:app@localhost:55432/grind_test \
TEST_SKIPRLS_URL=postgresql://skiprls:skiprls@localhost:55432/grind_test \
GRIND_BACKEND_DIR=../grind-backend npm run test:data
```

Never point these at Neon: the tests wipe the `user` table.

## Signed-in browser tests

`npm run test:signed-in` drives the real site as a regular (non-owner) person. It needs the same
database plus a production build (`npm run build`):

    TEST_ADMIN_URL=<admin url> GRIND_DATABASE_URL=<app url> npm run test:signed-in

`tests/signed-in/session.mjs` writes a person and a session straight into the test database and sets
Better Auth's signed cookie, so no email or Google sign-in is involved. Test databases only.
