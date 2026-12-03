// The formal case study (/projects/emissions-dashboard/case-study). Same shape as caseStudies/*.js,
// rendered by the normal CaseStudy component so it works in every look. It is deliberately NOT in
// caseStudies/index.js until the show is published (that list feeds search and the Windows apps).
import { cues, booth, show } from "./index.js";

const cue = (id) => cues.find((c) => c.id === id);
const point = (id) => ({ title: cue(id).call, body: cue(id).why });
const exhibit = (id) => booth.find((b) => b.id === id);

export const emissionsCaseStudy = {
  id: show.slug,
  slug: show.slug,
  title: "Grand Theatre Emissions Dashboard",
  badge: { label: "Product Manager", color: "accent-2" },
  kicker: "Next.js · FastAPI · Neon",
  summary: "Replacing a 300-row carbon spreadsheet at a 125-year-old theatre with a web app staff can log in seconds. I co-lead the student team building it.",
  marginNote: "progress, not perfection",
  stage: "In progress · Act III, Sprint 2 · Handoff April 2027",
  // internal: opens in the same tab (the show), not a new one
  actions: [{ label: "Watch the show", href: `/projects/${show.slug}`, icon: "play", color: "accent", internal: true }],
  modern: { file: "grand-theatre.md", prompt: "omj@server:~$", glow: "accent-2", layout: "single" },
  sections: [
    {
      id: "overview",
      label: "Overview",
      blocks: [
        { type: "heading", text: "The problem", color: "accent" },
        { type: "text", body: "The Grand Theatre in London, Ontario tracks the carbon footprint of everything it buys and moves, from artist flights to printed programs, in one Excel workbook. Each department has its own sheet with 24 columns, and every one of the 300 rows has its own hand-written formula. The total is about 150 tonnes of CO2e a year. Getting that number means merging sheets by hand, and the column for eco-friendly alternatives is filled in on 14% of rows." },
        { type: "text", body: "The real risk is adoption. If logging an item takes more than a few seconds, staff stop doing it, so convenience became the first requirement." },
        { type: "heading", text: "My role", color: "accent" },
        { type: "text", body: "I'm one of two product managers, with Adeline Lue Sang, on a Tech for Social Impact team at Western University. Six student developers work five hours a week each, and some of them are writing code for the first time. I own scope and the roadmap, run the client relationship, write the sprint tickets, and set up the repo, CI and database myself so the team could start contributing on day one." },
        { type: "heading", text: "Stack", color: "accent-2" },
        { type: "tags", items: exhibit("stack").tags },
      ],
    },
    {
      id: "decisions",
      label: "Key decisions",
      blocks: [
        { type: "heading", text: "Key decisions", color: "accent" },
        { type: "text", variant: "lead", body: "Eight of the 24 calls I've made so far. The rest are in the show." },
        { type: "points", tone: "accent", items: ["redesign-not-digitise", "apis-for-facts", "form-first", "minimise-ai", "confidence-tags", "one-big-table", "tickets-by-skill", "never-edit-a-sprint"].map(point) },
      ],
    },
    {
      id: "system",
      label: "How it works",
      blocks: [
        { type: "heading", text: "From a receipt to a number", color: "accent" },
        { type: "text", body: exhibit("intake-pipeline").body },
        { type: "flow", steps: [
          { label: "Log it", sub: "form now, email later", color: "accent" },
          { label: "Draft", sub: "nothing is final yet", color: "accent-2" },
          { label: "Fill gaps", sub: "AI last", color: "warn" },
          { label: "Calculate", sub: "our own engine", color: "accent" },
          { label: "Confirm", sub: "one tap", color: "ok" },
        ] },
        { type: "heading", text: "Data model", color: "accent-2" },
        { type: "text", body: exhibit("schema").body },
        { type: "text", body: exhibit("confidence-tags").body },
        { type: "heading", text: "Foundations", color: "accent-2" },
        { type: "text", body: exhibit("monorepo-ci").body },
      ],
    },
    {
      id: "status",
      label: "Where it stands",
      blocks: [
        { type: "heading", text: "Where it stands", color: "accent" },
        { type: "text", body: "The repo, CI, database and sign-in are done. The client has reviewed our wireframes and their feedback (new categories, three user levels, hidden prices, a drafts inbox) is going into sprint 2. Next come the item form, the calculation engine and the dashboard, then the public report, the integrations and handoff to the theatre in April 2027." },
        { type: "note", body: "This case study is updated as the project moves. Last updated November 2026." },
      ],
    },
  ],
};
