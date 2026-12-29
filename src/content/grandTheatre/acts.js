// The season. Every scene and cue belongs to one act. `light` is the Stage lighting preset.
// `status`: "done" | "now" | "next". Change it when the project moves on.
//
// `intermission` is the stat card shown after a finished act. Only real, sourced numbers.
// value: a number (it rolls up like a counter), "decisions" (counts the Decisions list up to this
// act, never typed), or text such as "7–8" (shown as is). `note` is optional small print.

export const acts = [
  { id: "scoping", number: "I", title: "Scoping", dates: "Oct 2026", light: "work", status: "done",
    line: "A spreadsheet, a whiteboard and a lot of questions.",
    intermission: [
      { value: 300, label: "rows in the spreadsheet we're replacing", note: "about 150 tonnes of CO2e" },
      { value: 6, label: "developers on the team", note: "3 of them coding for the first time" },
      { value: 30, label: "dev-hours a week", note: "6 devs, 5 hours each" },
      { value: "7–8", label: "hours a week from each PM" },
    ] },
  { id: "foundations", number: "II", title: "Foundations", dates: "Nov to Dec 2026", light: "cool", status: "done",
    line: "Repo, CI, schema and database before a single feature.",
    intermission: [
      { value: "decisions", label: "decisions made", note: "every one is listed under Decisions" },
      { value: 16, label: "wireframe pages", note: "3 rounds before the client saw them" },
      { value: 6, label: "tools compared", note: "3 carbon APIs and 3 scraper setups" },
      { value: 19, label: "database tables", note: "in schema v3, after client feedback" },
    ] },
  { id: "build", number: "III", title: "The Build", dates: "Dec 2026 to Mar 2027", light: "warm", status: "now",
    line: "Sprints, the form, the calculation engine and the dashboard." },
  { id: "opening", number: "IV", title: "Opening Night", dates: "Mar to Apr 2027", light: "show", status: "next",
    line: "Testing, docs and handing it to the theatre." },
];
