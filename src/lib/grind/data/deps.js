import { accountsOn } from "../access";
import { pool } from "../db";
import { getUser } from "../session";

const origin = () => {
  try {
    return new URL(process.env.BETTER_AUTH_URL).origin;
  } catch {
    return null;
  }
};

export const deps = { accountsOn, getUser, pool: () => pool, origin };
