import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { isOwnerEmail, mayCreateAccount } from "./access";
import { pool } from "./db";
import { emailAllowance, sendSignInEmail } from "./email";
import { NAME } from "@/lib/grind/brand";

const DAY = 60 * 60 * 24;

async function userExists(email) {
  const { rowCount } = await pool.query(`select 1 from "user" where lower(email) = lower($1)`, [email]);
  return rowCount > 0;
}

const build = () => betterAuth({
  appName: NAME,
  baseURL: process.env.BETTER_AUTH_URL,
  database: pool,
  trustedOrigins: [process.env.BETTER_AUTH_URL].filter(Boolean),
  telemetry: { enabled: false },
  emailAndPassword: { enabled: false },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      prompt: "select_account",
      mapProfileToUser: () => ({ image: null }),
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "user", input: false },
    },
  },
  session: {
    expiresIn: 30 * DAY,
    updateAge: DAY,
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/magic-link": { window: 5 * 60, max: 5 },
      "/magic-link/verify": { window: 60, max: 10 },
      "/sign-in/social": { window: 60, max: 10 },
    },
  },
  advanced: {
    cookiePrefix: "grind",
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (!mayCreateAccount(user.email)) {
            throw new APIError("FORBIDDEN", { code: "INVITE_ONLY", message: `${NAME} is invite-only during the beta.` });
          }
          return { data: { ...user, image: null, role: isOwnerEmail(user.email) ? "owner" : "user" } };
        },
      },
    },
  },
  plugins: [
    magicLink({
      expiresIn: 5 * 60,
      storeToken: "hashed",
      sendMagicLink: async ({ email, url }) => {
        if (!mayCreateAccount(email) && !(await userExists(email))) return;
        if (!(await emailAllowance(email))) return;
        await sendSignInEmail(email, url);
      },
    }),
    nextCookies(),
  ],
});

const g = globalThis;

export function getAuth() {
  return (g.__grindAuth ??= build());
}
