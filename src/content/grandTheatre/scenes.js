// The timeline. Most updates are one new entry at the bottom of this list.
//
// type: moment | food | timelapse | team | client | milestone, or
//   build    -> also linked from Tech (set `booth` to an id in booth.js)
//   decision -> its decision shows in the scene's Notes (set `cue` to an id in cues.js)
// Every scene appears on the Stage under its act. Behind-the-scenes photos and timelapses that
// aren't part of the story go on the Green Room wall instead (greenRoom.js).
//
// media items: { kind: "image", src, alt, fit? }   fit: "contain" for screenshots/wireframes (no crop)
//              { kind: "video", poster, loop, full?, caption }   full = Supabase link, plays on press only
// `more` is the scene's Notes. Leave it out for quick moments.
// onStage: false keeps a scene in the record but off the Stage (cut for length; flip it back any time).
// Media is added once Junior picks it; scenes without media render text only.

export const scenes = [
  {
    id: "the-spreadsheet", date: "2026-10-08", act: "scoping", type: "milestone",
    title: "The spreadsheet we're replacing",
    line: "300 hand-typed rows, a formula on each one, about 150 tonnes of CO2e.",
    more: {
      body: "The theatre tracks everything it buys and moves in one Excel workbook: a sheet per department, 24 columns, factors looked up by hand from a 95-item reference list. Getting a theatre-wide total means merging sheets. There's a column for an eco-friendly alternative, and it's filled in on 14% of rows. The \"used eco option\" box was never ticked once.",
    },
  },
  {
    id: "whiteboard-scoping", date: "2026-10-08", act: "scoping", type: "milestone",
    title: "Scoping it on a whiteboard",
    line: "One whiteboard session turned into a mind map, a roadmap and a 13-slide client deck.",
    media: [
      { kind: "image", src: "/assets/theatre/img-7655-1920.webp", alt: "Adeline, the co-PM, at a wall of whiteboards covered in the first plan for the system" },
    ],
    more: {
      body: "After the first client call, my co-PM and I mapped the whole system on a whiteboard: who logs what, how an item becomes a number, what the client sees. We turned it into draw.io diagrams that we could edit and present to the client.",
    },
  },
  {
    id: "dev-kickoff", date: "2026-10-25", act: "scoping", type: "team",
    title: "Kickoff: three designing, three researching, everyone learning",
    line: "A 20-slide kickoff deck in the Grand's brand and a plan for six devs at five hours a week.",
    cue: "research-without-ai",
    more: {
      body: "Three devs took wireframes, three took research (scrapers, carbon APIs, the building's automation system), and everyone started on React, SQL and FastAPI with a tiny version of our app as homework. The first deck came out in generic colours and I rejected it and gave feedback on using the theatre's own branding. The second one used the theatre's red and black.",
    },
  },
  {
    id: "backend-talk", date: "2026-11-05", act: "foundations", type: "team", onStage: false, // merged into devs-ready
    title: "Teaching the backend concepts to the developers",
    line: "FastAPI, schemas, ORMs, row-level security, Pydantic and how services talk to each other.",
    more: {
      body: "The hard part was giving them the necessary info without overloading them. I used a restaurant analogy to show my developers how the frontend, backend, database and APIs work together to make one piece of software.",
    },
  },
  {
    id: "repo-setup", date: "2026-11-10", act: "foundations", type: "build", onStage: false, // its story lives in Tech
    title: "Setting up the repo myself",
    line: "Monorepo, Biome, Ruff, pre-commit, Docker and CI, set up by hand on Windows.",
    booth: "monorepo-ci", cue: "foundations-first",
    more: {
      body: "The pre-commit Biome hook failed with \"/bin/sh not found\" on Windows, then a nested-config error. The first CI run failed on a type that only exists after Next generates it, and a later one failed on permissions. Each fix went into the README so the next person on Windows doesn't hit the same wall.",
    },
  },
  {
    id: "api-pivot", date: "2026-11-11", act: "foundations", type: "decision",
    title: "The API pivot",
    line: "Carbon calculator APIs turned out to be black boxes, so we own the math.",
    cue: "apis-for-facts", booth: "intake-pipeline",
    more: {
      body: "The devs' research compared SQUAKE, Carbon Interface and Green Calculus. None confirmed Canadian factors, the useful tiers were expensive, and none show their work. I asked the team to talk through the problem before jumping to tools, and my co-PM and I flipped what we want to use the APIs for: they answer factual questions (how far, which airport), and our own engine turns those facts into CO2e.",
    },
  },
  {
    id: "schema-review", date: "2026-11-16", act: "foundations", type: "build",
    title: "Schema v1 to v2",
    line: "Reviewed the devs' draft schema and changed their multiple tables idea into one big table for ease of use, scalability and an easier handoff. It went live on main two days later.",
    booth: "schema", cue: "one-big-table",
  },
  {
    id: "database-live", date: "2026-11-18", act: "foundations", type: "build", onStage: false, // folded into schema-review
    title: "Database live on main",
    line: "17 tables, the first migration, seed data and a health check, merged to main.",
    booth: "stack",
  },
  {
    id: "sprint-one", date: "2026-11-19", act: "foundations", type: "team", onStage: false, // merged into devs-ready
    title: "Sprint 1 tickets",
    line: "Three backend tickets sized to three skill levels, and one frontend task split between three devs.",
    cue: "tickets-by-skill",
    more: {
      body: "Each ticket has context, a contract to code against before the backend exists, exact file paths, acceptance criteria, tests, a five-hour time box and rules for developing with AI: never paste secrets, don't let AI invent the API shape, and understand what you ship.",
    },
  },
  {
    id: "devs-ready", date: "2026-11-19", act: "foundations", type: "team",
    title: "Getting six devs ready to build",
    line: "A backend crash course, then Sprint 1 tickets sized to each dev's skill level.",
    cue: "tickets-by-skill",
    more: {
      body: "The hard part was teaching FastAPI, schemas, ORMs and row-level security without overloading them, so I used a restaurant analogy to show how the frontend, backend, database and APIs work together. Then I wrote Sprint 1: three backend tickets sized to three skill levels, and one frontend task split between three devs. Each ticket has context, a contract to code against before the backend exists, exact file paths, acceptance criteria, tests, a five-hour time box and rules for developing with AI: never paste secrets, don't let AI invent the API shape, and understand what you ship.",
    },
  },
  {
    id: "first-client-visit", date: "2026-11-18", act: "foundations", type: "client",
    title: "First visit to the Grand",
    line: "The client said it best: progress, not perfection.",
    media: [
      { kind: "image", src: "/assets/theatre/dsc01688-1920.webp", alt: "The team in TSI hoodies with two of the Grand's staff, in front of the Grand Theatre stage backdrop" },
      { kind: "video", poster: "/assets/theatre/c0433-poster.jpg", loop: "/assets/theatre/c0433-loop.mp4", caption: "Walking through the Grand on the tour" },
      { kind: "image", src: "/assets/theatre/dsc01685-1920.webp", alt: "Team members listening in the Drewlo Lounge" },
      { kind: "video", poster: "/assets/theatre/c0449-poster.jpg", loop: "/assets/theatre/c0449-loop.mp4", caption: "The Grand's team walking us through how they work" },
      { kind: "image", src: "/assets/theatre/img-7591-1920.webp", alt: "The team seated around tables in the Drewlo Lounge during the meeting" },
      { kind: "image", src: "/assets/theatre/img-7589-1920.webp", alt: "The view from the back of the room as the Grand's staff present by the window" },
    ],
  },
  {
    id: "wireframe-feedback", date: "2026-11-28", act: "foundations", type: "client",
    title: "The client reviews our wireframes",
    line: "Sixteen pages after three rounds. They asked for new categories, three user levels, hidden prices and a drafts inbox.",
    media: [
      { kind: "image", src: "/assets/theatre/main-page-1920.webp", fit: "contain", alt: "Wireframe of the main dashboard: our carbon footprint, a chart, emissions by department and recent activity" },
      { kind: "image", src: "/assets/theatre/log-new-item-step-1-transportation-1920.webp", fit: "contain", alt: "Wireframe of logging a new item, step one, with Transportation selected" },
      { kind: "image", src: "/assets/theatre/log-new-item-step-4-1920.webp", fit: "contain", alt: "Wireframe of the last step: an estimated carbon footprint of 90 kg CO2e" },
      { kind: "image", src: "/assets/theatre/staff-sign-in-1-1920.webp", fit: "contain", alt: "Wireframe of the staff sign-in page over a photo of the Grand's auditorium" },
    ],
    cue: "never-edit-a-sprint",
    more: {
      body: "The client added Materials, Printing and Utilities as categories, asked for three user levels and groups, wanted prices hidden from most staff, and asked for a \"Your Drafts\" list for anything that comes in by email. I mapped every request to a backend change and moved all of it to sprint 2.",
    },
  },
  {
    id: "it-call", date: "2026-12-17", act: "foundations", type: "client",
    title: "Planning the move to Azure with the theatre's IT",
    line: "The theatre is moving off physical servers to cloud based solutions, so the dashboard will live in its Azure, with staff signing in on the accounts they already have.",
    cue: "azure-equivalents",
    more: {
      body: "We walked the theatre's IT team through the dashboard tech stack and how receipts would come in by email. After the call we swapped every tool that had an Azure equivalent (all tools within a contained resource group), drew the whole system on one page, and wrote the deployment plan with the exact access we need from IT. The first deployment is aimed at February. The full drawing is in Tech, under System.",
    },
  },
];
