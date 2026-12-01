// The Booth: how it's built. Each exhibit is one fader on the lighting board, and `diagram`
// is what the panel draws when that fader is up. Plain data, so it can be edited like the rest.
// `cues` lists the decisions (cues.js ids) behind it; the panel shows them inline.
// Never put internal addresses, links or client staff names in here: check-content blocks them.

export const booth = [
  {
    id: "stack", label: "Stack",
    title: "Next.js, FastAPI and Postgres",
    body: "A Next.js and TypeScript front end, a Python FastAPI back end with SQLAlchemy and Alembic, Postgres 17 on Neon, and Clerk for sign-in. Everything runs in Docker so the theatre's IT can host it on Azure or AWS later.",
    tags: ["Next.js 16", "TypeScript", "Tailwind", "FastAPI", "SQLAlchemy", "Alembic", "PostgreSQL (Neon)", "Clerk", "Docker", "GitHub Actions"],
    cues: ["neon-now", "stay-on-clerk"],
    diagram: {
      kind: "stack",
      layers: [
        { name: "Browser", tech: "Next.js, TypeScript, Tailwind", note: "Staff log items and read the dashboard" },
        { name: "API", tech: "FastAPI, SQLAlchemy, Alembic", note: "Checks every entry and runs the carbon engine" },
        { name: "Database", tech: "PostgreSQL 17 on Neon", note: "Standard Postgres, so it can move hosts" },
      ],
      side: { name: "Sign-in", tech: "Clerk, with staff Microsoft accounts" },
      wrap: "Docker: the same containers on a laptop, in CI, and on Azure or AWS later",
    },
  },
  {
    id: "intake-pipeline", label: "Intake",
    title: "From a receipt to a number",
    body: "Anything a staff member logs becomes a draft. Gaps get filled from a cache, then what we know about the seller, then a supplier table, then category defaults, and AI only as a last resort. Our engine calculates the CO2e, and the buyer confirms it in one tap.",
    cues: ["apis-for-facts", "tim-for-flights", "minimise-ai"],
    diagram: {
      kind: "flow",
      stages: [
        { name: "Log it", items: ["New item form", "Forward an email receipt (phase 2)", "Paste a product link (phase 2)"] },
        { name: "Draft", items: ["Saved even if it's incomplete", "Sorted into travel, materials, printing, food, utilities or other"] },
        { name: "Fill gaps", ladder: ["Our cache", "What we know about the seller", "The supplier table", "Category defaults", "AI, last resort"],
          note: "AI only fills a gap on items over $200, with spend capped and every call logged." },
        { name: "Calculate", items: ["APIs answer facts: routes, distances, airports", "Flights use Google's Travel Impact Model", "Our engine turns facts into CO2e from published factors"] },
        { name: "Confirm", items: ["The buyer checks it in one tap", "Database rules apply from here", "It lands on the dashboard"] },
      ],
    },
  },
  {
    id: "confidence-tags", label: "Confidence",
    title: "Confirmed, inferred or default",
    body: "Every value carries a tag saying where it came from. The dashboard can show how much of the footprint rests on estimates, which matters when the theatre publishes the number.",
    cues: ["confidence-tags"],
    diagram: {
      kind: "confidence",
      tags: {
        confirmed: "Someone saw it on a receipt or typed it in",
        inferred: "Worked out from the seller or the product link",
        default: "The typical value for that category",
      },
      example: {
        title: "Example entry: a costume bought online",
        rows: [
          { field: "Price", value: "$240.00", tag: "confirmed", from: "The receipt" },
          { field: "Seller", value: "Matched supplier", tag: "confirmed", from: "The receipt" },
          { field: "Country of origin", value: "China", tag: "inferred", from: "The seller's usual origin" },
          { field: "Shipping", value: "Courier", tag: "inferred", from: "The seller's usual method" },
          { field: "Weight", value: "1.2 kg", tag: "default", from: "Typical for costumes" },
        ],
      },
    },
  },
  {
    id: "schema", label: "Schema",
    title: "One big entries table",
    body: "One entries table for every kind of item, with database rules that only apply once an entry is confirmed. Emission factors carry a source and a valid-from date so they can change without rewriting history, and admin-made fields live in JSON so they never need a migration.",
    cues: ["one-big-table", "no-legs-table", "no-migration-fields"],
    diagram: {
      kind: "schema",
      versions: [
        {
          id: "v1", label: "v1", date: "2026-11-16", caption: "The devs' draft",
          groups: [
            { name: "People and teams", tables: ["users", "departments", "projects", "user_projects"] },
            { name: "Entries", tables: ["entries", "entry_details"] },
            { name: "Intake and calculation", tables: ["receipts", "product_scrapes", "field_confidence", "emission_calculations"] },
            { name: "Reference data", tables: ["categories", "emission_factors", "airports"] },
            { name: "Not designed yet", later: true, tables: ["form_fields", "energy_readings"] },
          ],
        },
        {
          id: "v3", label: "v3", date: "2026-11-29", caption: "After client feedback",
          groups: [
            { name: "People and teams", tables: ["users", "departments", "projects", "user_projects", "groups", "user_groups"] },
            { name: "Entries", tables: ["entries"] },
            { name: "Intake and calculation", tables: ["intake_items", "product_scrapes", "field_confidence", "emission_calculations", "calculation_factors"] },
            { name: "Reference data", tables: ["categories", "emission_factors", "airports", "suppliers", "category_defaults"] },
            { name: "Admin settings", tables: ["form_fields", "app_settings"] },
            { name: "Later", later: true, tables: ["energy_readings"] },
          ],
        },
      ],
      changes: [
        "entry_details merged into entries: one table, with rules that bite once an entry is confirmed",
        "Entries are draft, confirmed or rejected, and never hard-deleted",
        "Receipts became intake items, so email, receipts and links share one path",
        "The outside calculator is gone: our engine, Google's TIM, or a manual value",
        "Emission factors have start and end dates, so old entries keep their old numbers",
        "Client feedback added printing and utilities, subcategories, groups and a way to hide prices",
      ],
    },
  },
  {
    id: "monorepo-ci", label: "CI",
    title: "Guardrails before features",
    body: "One repo for client and server, linting and formatting on every commit, and CI that type-checks, builds and tests both halves against a throwaway Postgres on every pull request. Main is protected and needs a review.",
    cues: ["foundations-first", "no-dependabot-updates"],
    diagram: {
      kind: "flow",
      stages: [
        { name: "Commit", items: ["Linting and formatting run first"] },
        { name: "Pull request", items: ["Client and server live in one repo"] },
        { name: "CI", items: ["Type-check", "Build", "Test both halves against a throwaway Postgres"] },
        { name: "Review", items: ["Main is protected", "Nothing merges without a review"] },
        { name: "Main", items: ["Security alerts on", "Version-update PRs off"] },
      ],
    },
  },
];
