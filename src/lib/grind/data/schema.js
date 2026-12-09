import { z } from "zod";
import { FIELD_IDS } from "../fields.js";
import { normCompany } from "../keys.js";
import { REGIONS } from "../../../app/grind/lib/normalize.js";

export const STATUSES = ["Applied", "Interviewing", "Offer", "Interview and Rejected", "Rejected"];

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const text = (max) => z.string().trim().max(max).refine((s) => !CONTROL.test(s), "contains control characters");
const optional = (schema) => schema.nullish().transform((v) => (v === "" || v == null ? null : v));

const link = text(2000).refine((s) => {
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}, "must be a full http(s) link");

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD").refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return false;
  const year = d.getUTCFullYear();
  return year >= 2000 && d.getTime() <= Date.now() + 2 * 86_400_000;
}, "must be a real date, not in the future");

const fields = {
  company: text(200).min(1, "is required"),
  role: optional(text(300)),
  location: optional(text(300)),
  link: optional(link),
  source: optional(text(100)),
  status: z.enum(STATUSES),
  date_applied: isoDate,
  notes: optional(text(10_000)),
};

export const newApplication = z.strictObject({
  ...fields,
  status: fields.status.default("Applied"),
  date_applied: fields.date_applied.optional(),
});

export const applicationPatch = z
  .strictObject(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()])))
  .refine((o) => Object.keys(o).length > 0, "nothing to change");

const set = (item, max) =>
  z.array(item).max(max).transform((xs) => [...new Set(xs)]);

const TERM = /^(Winter|Spring|Summer|Fall) 20\d\d$/;

export const settings = z.strictObject({
  tracks: set(z.enum(FIELD_IDS), FIELD_IDS.length),
  regions: set(z.enum(REGIONS), REGIONS.length),
  terms: set(z.string().regex(TERM, "must look like 'Summer 2027'"), 12),
  targets: z
    .array(text(80).min(1))
    .max(50)
    .transform((xs, ctx) => {
      const seen = new Map();
      for (const name of xs) {
        const key = normCompany(name);
        if (!key) {
          ctx.addIssue({ code: "custom", message: `"${name}" isn't a company name` });
          return z.NEVER;
        }
        if (!seen.has(key)) seen.set(key, name);
      }
      return [...seen.values()];
    }),
});

/** Deleting your account has to say so in the request itself, so nothing can do it by accident. */
export const deleteAccount = z.strictObject({ confirm: z.literal("delete") });

export const peekRequest = z.strictObject({ url: z.string().trim().min(1).max(2000) });

export const uuid = z.uuid();

export function parse(schema, value) {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const issues = r.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message }));
  const err = new Error("Some fields need fixing.");
  err.status = 400;
  err.code = "INVALID";
  err.extra = { issues };
  throw err;
}
