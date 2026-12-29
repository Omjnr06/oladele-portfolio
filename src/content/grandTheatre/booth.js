// The Booth: how it's built. Each exhibit is one fader on the lighting board, and `diagram`
// is what the panel draws when that fader is up. Plain data, so it can be edited like the rest.
// `cues` lists the decisions (cues.js ids) behind it; the panel shows them inline.
// Never put internal addresses, links or client staff names in here: check-content blocks them.

export const booth = [
  {
    id: "deploy", label: "System",
    title: "How it's built",
    body: "After the call with the theatre's IT, the whole dashboard moved into the theatre's own Azure. Play a journey to watch a request, a receipt or a code change move through it, or pick any piece to see what it talks to.",
    cues: ["azure-equivalents", "database-on-its-own", "managed-identity"],
    diagram: {
      kind: "system",
      heading: "System design",
      // Zones are drawn boxes: [x0, y0, x1, y1] in % of the drawing (`p` is the phone layout).
      // An edge can point at a zone with "@id" (the registry ships to all of our code at once).
      zones: [
        { id: "azure", label: "The Grand Theatre's Azure", short: "Azure", key: "Azure services the theatre runs", at: [20, 7, 90, 100], p: [20, 8, 101, 99] },
        { id: "code", label: "Our code", sub: "Docker images", short: "Our code", key: "Our code, shipped as Docker images", at: [23, 9, 43, 100], p: [22, 9, 46, 95] },
      ],
      outsideKey: "Outside: people and outside services",
      outsideShort: "Outside",
      // Scrolling into Tech plays these journeys in order, at the speed you scroll (both ways).
      scroll: ["use", "receipt"],
      scrollIntro: "Keep scrolling: first someone uses the dashboard, then a receipt comes in by email.",
      idle: "Play a journey, or pick any piece to see what it does.",
      // Each piece: a plain name, the product under it, and a hand-drawn icon. at / p: [x, y] in %
      // (desktop / phone). `detail` and `does` show in its card; `was` is what it replaced.
      nodes: [
        { id: "website", icon: "website", name: "Theatre website", short: "Website", tech: "Outside provider", at: [6, 20], p: [8, 16],
          detail: "The theatre's public site", does: "Links to the public report, which needs no login." },
        { id: "staff", icon: "people", name: "Staff", short: "Staff", tech: "Microsoft accounts", at: [6, 44], p: [8, 46],
          detail: "Their own Microsoft work accounts", does: "Log items, review drafts and read the dashboard." },
        { id: "inbox", icon: "envelope", name: "Receipts inbox", short: "Inbox", tech: "Shared mailbox", at: [6, 88], p: [8, 80],
          detail: "A shared theatre mailbox", does: "Staff forward receipts here, and each one gets a reply with a link to review its draft." },
        { id: "clerk", icon: "badge", name: "Sign-in", short: "Sign-in", tech: "Clerk", at: [14, 0], p: [34, 0],
          detail: "Clerk, with Sign in with Microsoft", does: "Checks who someone is before the dashboard opens. It stayed after the IT call: it already signs staff in with Microsoft." },
        { id: "github", icon: "branch", name: "Code", short: "GitHub", tech: "GitHub Actions", at: [96, 4], p: [92, 0],
          detail: "The repo and GitHub Actions", does: "A merge to main builds new Docker images for whatever changed and pushes them to the registry." },
        { id: "tim", icon: "plane", name: "Flight emissions", short: "Flights", tech: "Google TIM", at: [99, 34], p: [64, 0],
          detail: "Google's Travel Impact Model", does: "Emissions for a specific flight. The only outside API left, because nothing on Azure does this." },
        { id: "frontend", icon: "screen", name: "Dashboard", short: "Dashboard", tech: "Next.js", at: [33, 22], p: [34, 25],
          detail: "Next.js front end on Azure Container Apps", does: "The staff dashboard, behind a login, and the public report page." },
        { id: "api", icon: "braces", name: "API", short: "API", tech: "FastAPI", at: [33, 50], p: [34, 51],
          detail: "FastAPI back end on Azure Container Apps", does: "Business logic, the carbon engine and every call to an outside service." },
        { id: "bot", icon: "robot", name: "Email bot", short: "Bot", tech: "Container Apps job", at: [33, 76], p: [34, 80],
          detail: "A Container Apps job", does: "Turns emailed receipts into drafts, sends review reminders and clears out old images and drafts." },
        { id: "registry", icon: "crates", name: "Image registry", short: "Registry", tech: "Container Registry", at: [70, 14], p: [88, 16],
          detail: "Azure Container Registry", does: "Holds the Docker images of our code. The three apps pull from it with a managed identity, so no token can expire and block a restart." },
        { id: "vault", icon: "key", name: "Secrets", short: "Secrets", tech: "Key Vault", at: [52, 23], p: [62, 28],
          detail: "Azure Key Vault", does: "The database password and API keys, kept out of the code." },
        { id: "maps", icon: "pin", name: "Distances", short: "Maps", tech: "Azure Maps", at: [70, 31], p: [88, 32],
          detail: "Azure Maps", was: "Google Maps", does: "Driving distances and address autocomplete for travel entries." },
        { id: "openai", icon: "chip", name: "AI, last resort", short: "AI", tech: "Azure OpenAI", at: [70, 51], p: [88, 48],
          detail: "Azure OpenAI", was: "a plain OpenAI API call", does: "Reads the odd product link, email or receipt the other tools can't. Last resort only, capped and logged." },
        { id: "db", icon: "cylinder", name: "Database", short: "Database", tech: "Azure PostgreSQL", at: [51, 70], p: [60, 70],
          detail: "Azure Database for PostgreSQL, in its own instance", was: "Neon", does: "All dashboard data. Its own instance, so its growth can't slow the app. Azure handles backups and updates." },
        { id: "storage", icon: "bucket", name: "Receipt images", short: "Images", tech: "Blob Storage", at: [82, 73], p: [88, 74],
          detail: "Azure Blob Storage", does: "Receipt images, kept beside their draft until someone approves it." },
        { id: "docint", icon: "receipt", name: "Receipt reader", short: "Reader", tech: "Document Intelligence", at: [52, 90], p: [60, 93],
          detail: "Azure AI Document Intelligence", was: "Google Cloud OCR", does: "Reads the seller, the items and the totals off a receipt so the bot can fill in a draft." },
      ],
      // from>to. `label` is the handwritten note on the arrow. `shift` moves a line sideways (two
      // arrows between the same pieces); `bend` curves it.
      edges: [
        { from: "website", to: "frontend", label: "public report" },
        { from: "staff", to: "frontend", label: "uses" },
        { from: "frontend", to: "clerk", label: "auth check", shift: -12 },
        { from: "clerk", to: "frontend", label: "signed in", shift: -12 },
        { from: "frontend", to: "api", label: "asks for data" },
        { from: "api", to: "db", label: "reads & writes" },
        { from: "api", to: "maps", label: "distances" },
        { from: "api", to: "tim", label: "flight emissions" },
        { from: "api", to: "openai", label: "last resort" },
        { from: "api", to: "storage", label: "shows the receipt" },
        { from: "vault", to: "api", label: "secrets" },
        { from: "vault", to: "bot", label: "secrets" },
        { from: "staff", to: "inbox", label: "forwards a receipt", shift: -10 },
        { from: "inbox", to: "staff", label: "review link", shift: -10 },
        { from: "inbox", to: "bot", label: "picks it up", shift: -10 },
        { from: "bot", to: "inbox", label: "replies", shift: -10 },
        { from: "bot", to: "docint", label: "reads it" },
        { from: "bot", to: "storage", label: "saves the image" },
        { from: "bot", to: "db", label: "creates a draft" },
        { from: "github", to: "registry", label: "new images" },
        { from: "registry", to: "@code", label: "deploys" },
      ],
      journeys: [
        { id: "use", label: "Using it", short: "Using it", steps: [
          { edges: ["staff>frontend", "website>frontend"], text: "Staff open the dashboard. The public report opens from the theatre's website with no login." },
          { edges: ["frontend>clerk", "clerk>frontend"], text: "Clerk checks who it is. Staff sign in with the Microsoft accounts they already have." },
          { edges: ["frontend>api"], text: "The dashboard asks the API for data." },
          { edges: ["vault>api", "api>db"], text: "The API takes its database password from Key Vault, then reads and writes." },
          { edges: ["api>maps", "api>tim", "api>openai"], text: "For a new trip, Azure Maps says how far and Google's Travel Impact Model gives flight emissions. Our own engine does the CO2e math." },
        ] },
        { id: "receipt", label: "A receipt arrives", short: "A receipt", camera: true, steps: [
          { edges: ["staff>inbox"], text: "A staff member forwards a receipt to the theatre's receipts inbox." },
          { edges: ["inbox>bot"], text: "The email bot picks it up." },
          { edges: ["bot>docint"], text: "Document Intelligence reads the seller, the items and the totals." },
          { edges: ["bot>storage", "bot>db"], text: "The image goes to storage and a draft goes to the database. Nothing is final yet." },
          { edges: ["bot>inbox", "inbox>staff"], text: "A reply goes back with a link to review the draft." },
          { edges: ["staff>frontend", "api>storage"], text: "Staff check the draft against the receipt beside it, fix it and publish. Images nobody reviews are deleted after two to three months." },
        ] },
        { id: "ship", label: "Shipping code", short: "Shipping", camera: true, steps: [
          { edges: ["github>registry"], text: "A merge to main runs GitHub Actions. It builds new Docker images for whatever changed and pushes them to the registry." },
          { edges: ["registry>@code"], text: "Database migrations run, then our three apps switch to the new images, pulled with a managed identity." },
          { edges: ["vault>api", "vault>bot"], text: "On start, the apps read their secrets from Key Vault. A test account then signs in to check the release." },
        ] },
      ],
      // Used by the formal case study's "Where it lives" list.
      swaps: [
        { from: "Neon", to: "Azure Database for PostgreSQL" },
        { from: "Google Maps", to: "Azure Maps" },
        { from: "Google Cloud OCR", to: "Azure AI Document Intelligence" },
        { from: "The OpenAI API", to: "Azure OpenAI" },
        { from: "Docker, host not decided", to: "Azure Container Apps" },
      ],
      kept: "Clerk stayed for sign-in, and Google's Travel Impact Model stayed for flights. New on Azure: Key Vault and a container registry.",
    },
  },
  {
    id: "stack", label: "Stack",
    title: "Next.js, FastAPI and Postgres",
    body: "A Next.js and TypeScript front end, a Python FastAPI back end with SQLAlchemy and Alembic, Postgres 17 managed by Azure, and Clerk for sign-in. Everything runs in Docker, so the same containers run on a laptop, in CI and on the theatre's Azure.",
    tags: ["Next.js 16", "TypeScript", "Tailwind", "FastAPI", "SQLAlchemy", "Alembic", "PostgreSQL (Azure)", "Clerk", "Docker", "Azure Container Apps", "GitHub Actions"],
    cues: ["neon-now", "stay-on-clerk"],
    diagram: {
      kind: "stack",
      layers: [
        { name: "Browser", tech: "Next.js, TypeScript, Tailwind", note: "Staff log items and read the dashboard" },
        { name: "API", tech: "FastAPI, SQLAlchemy, Alembic", note: "Checks every entry and runs the carbon engine" },
        { name: "Database", tech: "PostgreSQL 17 on Azure", note: "Its own instance, so its growth can't slow the app" },
      ],
      side: { name: "Sign-in", tech: "Clerk, with staff Microsoft accounts" },
      wrap: "Docker: the same containers on a laptop, in CI, and on the theatre's Azure",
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
