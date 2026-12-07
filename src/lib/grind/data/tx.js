// Every read or write of a person's data goes through here. Two independent locks:
//  1. `app.user_id` is set for the transaction, so Postgres row-level security only shows their rows;
//  2. every query in this folder also filters `user_id = tx.userId` itself.
// The id comes from the signed-in session only, never from the request.

export async function withUser(pool, userId, fn) {
  if (typeof userId !== "string" || !userId) throw new Error("withUser: no user");
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const out = await fn({ userId, query: (text, values) => client.query(text, values) });
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
