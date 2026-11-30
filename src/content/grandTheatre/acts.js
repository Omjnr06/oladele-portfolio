// The season. Every scene and cue belongs to one act. `light` is the Stage lighting preset.
// `status`: "done" | "now" | "next". Change it when the project moves on.

export const acts = [
  { id: "scoping", number: "I", title: "Scoping", dates: "Oct 2026", light: "work", status: "done",
    line: "A spreadsheet, a whiteboard and a lot of questions." },
  { id: "foundations", number: "II", title: "Foundations", dates: "Nov 2026", light: "cool", status: "done",
    line: "Repo, CI, schema and database before a single feature." },
  { id: "build", number: "III", title: "The Build", dates: "Dec 2026 to Mar 2027", light: "warm", status: "now",
    line: "Sprints, the form, the calculation engine and the dashboard." },
  { id: "opening", number: "IV", title: "Opening Night", dates: "Mar to Apr 2027", light: "show", status: "next",
    line: "Testing, docs and handing it to the theatre." },
];
