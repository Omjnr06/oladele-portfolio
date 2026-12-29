// The formal case study (/projects/emissions-dashboard/case-study). Same shape as caseStudies/*.js,
// rendered by the normal CaseStudy component so it works in every look. It is deliberately NOT in
// caseStudies/index.js until the show is published (that list feeds search and the Windows apps).
import { cues, booth, show } from "./index.js";

const cue = (id) => cues.find((c) => c.id === id);
const point = (id) => ({ title: cue(id).call, body: cue(id).why });
const exhibit = (id) => booth.find((b) => b.id === id);
const KEY = ["redesign-not-digitise", "apis-for-facts", "form-first", "minimise-ai", "confidence-tags", "one-big-table", "tickets-by-skill", "never-edit-a-sprint", "azure-equivalents"];

export const emissionsCaseStudy = {
  id: show.slug,
  slug: show.slug,
  title: "Grand Theatre Emissions Dashboard",
  badge: { label: "Product Manager", color: "accent-2" },
  kicker: "Next.js · FastAPI · Azure",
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
        { type: "text", variant: "lead", body: `${KEY.length} of the ${cues.length} calls I've made so far. The rest are in the show.` },
        { type: "points", tone: "accent", items: KEY.map(point) },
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
        { type: "heading", text: "Where it lives", color: "accent" },
        { type: "text", body: "On 17 December we met the theatre's IT team. The theatre is moving off its own servers and onto Azure, so the dashboard will live in the theatre's own Azure, and staff will sign in with the Microsoft accounts they already have. After the call I swapped every tool that had an Azure equivalent and drew the whole system on one page." },
        { type: "image", src: "/assets/theatre/deploy-map-1920.webp", alt: "The system on Azure: the front end, API and email bot on Container Apps, a managed Postgres database, Key Vault, file storage, an image registry, Azure Maps, Document Intelligence and Azure OpenAI inside the theatre's Azure, with sign-in, GitHub and Google's Travel Impact Model outside it" },
        { type: "points", tone: "neutral", items: exhibit("deploy").diagram.swaps.map((s) => ({ title: s.to, body: `Was ${s.from}.` })) },
        { type: "text", body: exhibit("deploy").diagram.kept },
        { type: "text", body: "Emailed receipts land in a shared mailbox, where a bot reads them with Document Intelligence and saves a draft with the image beside it. Nothing is final until a staff member reviews it. A merge to main builds new Docker images with GitHub Actions, pushes them to the registry and switches the apps over. The first deployment is aimed at February." },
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
        { type: "text", body: "The repo, CI, database and sign-in are done. The client has reviewed our wireframes and their feedback (new categories, three user levels, hidden prices, a drafts inbox) is going into sprint 2. The deployment is planned with the theatre's IT, and the first deploy to Azure is aimed at February. Next come the item form, the calculation engine and the dashboard, then the public report, the integrations and handoff to the theatre in April 2027." },
        { type: "note", body: "This case study is updated as the project moves. Last updated December 2026." },
      ],
    },
  ],
};
