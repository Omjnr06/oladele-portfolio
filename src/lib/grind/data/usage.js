import { pool } from "../db";

/**
 * Usage totals across everyone (counts only, never rows), from grind_usage_stats() in grind-backend's
 * migration 0005. Null when accounts aren't set up here; { error } if the database can't answer
 * (for example before that migration has run).
 */
export async function usageStats() {
  if (!process.env.GRIND_DATABASE_URL) return null;
  try {
    const { rows } = await pool.query("select grind_usage_stats() as s");
    return rows[0].s;
  } catch (e) {
    return { error: /grind_usage_stats/.test(e.message) ? "The usage function isn't in the database yet: it's added by grind-backend migration 0005 on its next run." : "Couldn't reach the Grind database." };
  }
}
