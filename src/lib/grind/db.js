import { Pool } from "pg";

const g = globalThis;

export const pool = (g.__grindPool ??= new Pool({
  connectionString: process.env.GRIND_DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
}));
