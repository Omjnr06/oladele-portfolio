// The Booth: how it's built. Each exhibit is one fader on the lighting board.
// `cues` lists the Prompt Book cues that explain it (they link back here).

export const booth = [
  {
    id: "stack", label: "Stack",
    title: "Next.js, FastAPI and Postgres",
    body: "A Next.js and TypeScript front end, a Python FastAPI back end with SQLAlchemy and Alembic, Postgres 17 on Neon, and Clerk for sign-in. Everything runs in Docker so the theatre's IT can host it on Azure or AWS later.",
    tags: ["Next.js 16", "TypeScript", "Tailwind", "FastAPI", "SQLAlchemy", "Alembic", "PostgreSQL (Neon)", "Clerk", "Docker", "GitHub Actions"],
    cues: ["neon-now", "stay-on-clerk"],
  },
  {
    id: "intake-pipeline", label: "Intake",
    title: "From a receipt to a number",
    body: "Anything a staff member logs becomes a draft. Gaps get filled from a cache, then what we know about the seller, then a supplier table, then category defaults, and AI only as a last resort. Our engine calculates the CO2e, and the buyer confirms it in one tap.",
    steps: ["Log it", "Draft", "Fill gaps", "Calculate", "Confirm"],
    cues: ["apis-for-facts", "tim-for-flights", "minimise-ai"],
  },
  {
    id: "confidence-tags", label: "Confidence",
    title: "Confirmed, inferred or default",
    body: "Every value carries a tag saying where it came from. The dashboard can show how much of the footprint rests on estimates, which matters when the theatre publishes the number.",
    cues: ["confidence-tags"],
  },
  {
    id: "schema", label: "Schema",
    title: "One big entries table",
    body: "One entries table for every kind of item, with database rules that only apply once an entry is confirmed. Emission factors carry a source and a valid-from date so they can change without rewriting history, and admin-made fields live in JSON so they never need a migration.",
    cues: ["one-big-table", "no-legs-table", "no-migration-fields"],
  },
  {
    id: "monorepo-ci", label: "CI",
    title: "Guardrails before features",
    body: "One repo for client and server, linting and formatting on every commit, and CI that type-checks, builds and tests both halves against a throwaway Postgres on every pull request. Main is protected and needs a review.",
    cues: ["foundations-first", "no-dependabot-updates"],
  },
];
