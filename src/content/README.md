# Site content

Everything the site says lives in this folder. Pages only decide how it looks, so editing a
file here updates every page in every look (Paper, Terminal and Windows) that shows it.

`npm run check-content` checks every file and runs automatically before each build. If you
break something it fails with a plain message like
`projects[3].stack must be a list`, and the site never deploys broken.

Every item has an `id` (lowercase-with-dashes). Don't change an `id` once it's live: links and
the future Ask Junior citations use it.

Inline formatting in text fields: `*words*` = emphasis, `[label](https://link)` = a link.

## I'm adding… where does it go?

| Adding | File | What to do |
| --- | --- | --- |
| A project or hackathon | `projects.js` | Copy an entry, give it a new `id` and the next `code` |
| A project on the home page (3 slots) | `projects.js` | Add `highlight: 1`, `2` or `3` plus a one line `tagline` |
| A role on the home page (3 slots) | `resume.js` | Add `highlight: 1`, `2` or `3` plus a one line `summary` |
| A job, role or club position | `resume.js` → `experience` | Copy an entry |
| A resume project bullet list | `resume.js` → `resumeProjects` | Copy an entry; `project` links it to `projects.js` |
| A skill | `resume.js` → `skills` | Add to the right `items` list |
| A photo in the home gallery | `gallery.js` | Put the image in `public/assets/images/`, add an entry |
| A social link | `contact.js` | Needs an `icon` the site knows: email, linkedin, github, devpost, instagram, x |
| A case study | `caseStudies/` | See below |
| A Grand Theatre update (photo, decision, milestone) | `grandTheatre/scenes.js` | See "Posting a Grand Theatre update" |
| A music clip | `src/app/music/data/musicLibrary.js` | Music keeps its own data for now |
| A search synonym (e.g. "llm" should find "OpenAI") | `searchAliases.js` | Add the word to the right group, or add a group |

## Collections

### `profile.js`
Name, title line, status, the two intro lines on home, and the resume PDF.
`now` is the NOW line in the OMJ card (delete it to hide the row).
`musicRole` is the id of a role in `resume.js` shown as "Currently:" in the home music spotlight (delete it to hide the line).

`openTo` and `locations` in `profile.js` fill the Contact panel.

A role's `logo` in `resume.js` is a file in `public/assets/logos/`; it pops up when someone hovers the role. Delete the field to show no logo.
Paper theme only: `course` fills the report header, and `marginNotes` are the handwritten notes
(`home`, `gallery`, `spotlight`, `projects`, `contact`, `resume`). Change the text freely; remove a key to hide that note.

### `projects.js`
```js
{
  id: "flowlytics",                 // unique, never changes
  code: "PROJECT 02",               // label shown on the card
  title: "Flowlytics (UofTHacks)",
  categories: ["DATA SCIENCE"],     // filter buttons are built from these
  stack: ["Python", "React"],
  summary: "One paragraph.",
  internship: true,                 // optional, shows the INTERNSHIP badge
  caseStudy: "pimplenet",           // optional, slug of a file in caseStudies/
  hackathon: true,                  // optional, files it under hackathons/ on /projects
  tag: "live users",                // optional, "shipped" (in production) or "live users" (people use it)
  links: { live: "https://…", github: "https://…" },   // both optional, use {} for none
  media: { image: "/assets/…", video: "/assets/….mp4", fit: "cover" | "contain", orientation: "portrait" },
                                    // big videos on Supabase: add loop (12s, 720p, no audio) for the Spotlight
                                    // and poster (jpg) so the full video only downloads when someone presses play
  highlight: 1,                     // optional, one of the 3 home page project cards (1 shows first)
  tagline: "One line for the home card.", // required when highlight is set
}
```

### `resume.js`
`skills`, `experience`, `resumeProjects`, `education`. Each entry is the fields you see on the
resume page plus an `id`. `project: "the-vault"` (optional) connects a role or resume project
to its entry in `projects.js`.

### `gallery.js`
`{ id, src, caption }`. The caption is what search shows (and finds), plus Ask Junior later.

### `contact.js`
`{ id, label, href, icon }`.

### `searchAliases.js`
`{ id, words: ["llm", "ai", "openai", …] }`. Searching any word in a group also finds the
others, so "llm" finds projects that only say "OpenAI". Lowercase only; a word can only be in
one group. Everything else in these files is searchable automatically (Ctrl K / ⌘K): project
stacks and summaries, case-study tags, resume skills and bullet points, music clips, photo
captions.

## Case studies

One file per case study in `caseStudies/`, added to the list in `caseStudies/index.js`, plus a
page at `src/app/projects/<slug>/page.js` (copy an existing one and change the slug).

```js
export const grandTheatre = {
  id: "grand-theatre",
  slug: "grand-theatre",            // the URL: /projects/grand-theatre
  project: "grand-theatre",         // optional, id in projects.js
  title: "Grand Theatre",
  badge: { label: "Project Manager", color: "accent-2" },
  kicker: "Next.js · FastAPI · Neon",
  summary: "One or two sentences under the title.",
  marginNote: "the one number that matters",  // optional, Paper theme handwritten note by the title
  stage: "In progress · …",         // optional yellow status pill
  actions: [{ label: "Read the report (PDF)", href: "/assets/….pdf", icon: "document", color: "accent" }],  // optional buttons
  modern: { file: "grand", prompt: "omj@server:~$", glow: "accent-2" },  // Modern pack flavour
  sections: [                       // each section is a tab (or one long page with layout: "single")
    { id: "overview", label: "Overview", blocks: [ /* blocks */ ] },
  ],
};
```

`modern.layout: "single"` shows every section on one page (like PimpleNet) instead of tabs.

### Blocks
| type | Fields | Looks like |
| --- | --- | --- |
| `heading` | `text`, `color` | `> Section title` |
| `text` | `body`, `variant?: "lead" \| "light"` | A paragraph. `lead` = muted intro under a heading |
| `tags` | `items: [string]` | Stack chips |
| `points` | `tone: "accent" \| "neutral" \| "warn"`, `items: [{ title, body, later? }]` | Bordered list of decisions / problems / iterations |
| `schema` | `groups: [{ name, note?, tables: [{ name, cols: [["col", "type"]] }] }]` | Database tables |
| `video` | `src`, `caption` | Click-to-expand video |
| `screens` | `items: [{ src, label }]` | Grid of app screens |
| `compare` | `items: [{ src, label }]` | Two images side by side |
| `image` | `src`, `alt`, `size?: "sm"` | One image |
| `figure` | `src`, `alt` | Framed image (graphs, outputs) |
| `flow` | `steps: [{ label, sub?, color }]` (2–5) | Pipeline boxes |
| `note` | `body` | Small grey footnote |
| `link` | `label`, `href` | `View full ERD →` style link |
| `resources` | `items: [{ label, href, meta } or { label, value, suffix?, tone? }]` | Repo / docs rows |
| `themeDemo` | `themes`, `initial` | The Vault's live theme switcher |

Colours: `accent`, `accent-2`, `ok`, `warn`, `err` follow the site theme. A `#rrggbb` hex is a
project's own brand colour and never changes with the theme.

A new **kind** of block = add it to `src/app/components/caseStudy/Blocks.jsx` (Modern), to the
list in `scripts/check-content.mjs`, and to each pack's renderer once packs exist.

## Posting a Grand Theatre update

The Grand Theatre show (`/projects/emissions-dashboard`) lives in `grandTheatre/`. It's live
(`published: true` in `show.js`); set it to `false` to hide it again (404, linked from nowhere).

| File | What's in it |
| --- | --- |
| `show.js` | Title, pitch, **Now playing** (`nowPlaying.act` + `label`), opening night, social links, photo credits, `teamPhoto` (the Curtain Call photo, a `greenRoom.js` id), `published` |
| `acts.js` | The 4 acts. Move `status: "now"` along as the project moves |
| `scenes.js` | The timeline. **Most updates are one new scene** |
| `cues.js` | Decisions, numbered in order (the Decisions room) |
| `booth.js` | Tech exhibits (the booth's faders and their diagrams) |
| `greenRoom.js` | **The Green Room wall: photos, food, timelapses. One line each** |
| `cast.js` | Credits. Add a dev's `review` (their words, a few at most) when they send it |
| `caseStudy.js` | The formal case study (normal blocks, see above) |

**To add photos or a timelapse to the Green Room (the easiest update):**

1. `npm run theatre-media -- --from "<folder>" "<file>"`. Clips: add `--crop` to trim black bars,
   `--cut 2.4-3.3` to drop a shaky stretch.
2. Paste the Green Room line it prints into `greenRoom.js`, then fix the date and write the
   `alt` (what's in the picture) and `caption` (one short line). Optional `tag`: team, food, work, client.
3. `npm run check-content`. It fails on leftover TODOs, missing files and future dates.

**To post a Stage update:**

1. Put the photos/clips in a folder and run
   `npm run theatre-media -- --from "<folder>"` (add `--start 12` to start a clip's loop 12 s in).
   It writes small files to `public/assets/theatre/` and prints a `media: [...]` block to paste.
   iPhone HEIC photos need `pip install pillow-heif` once.
2. Add a scene to the bottom of `scenes.js`:
   ```js
   {
     id: "pizza-after-sprint-2", date: "2026-12-09", act: "build", type: "food",
     title: "Pizza after sprint 2",
     line: "One sentence for the timeline.",
     media: [ /* pasted from step 1, fill in the TODOs */ ],
     more: { body: "Optional: the scene's Notes." },   // leave out for quick moments
   }
   ```
   `type` is one of moment, food, timelapse, team, build (needs `booth`), decision (needs
   `cue`), client, milestone. Every scene is on the Stage; behind-the-scenes photos go on the
   Green Room wall instead (above). Each act is one pinned screen with a setlist, so keep an act
   to about five scenes: to retire one without deleting it, add `onStage: false`.
3. A new decision? Add it to `cues.js` where it belongs in time. Numbers are automatic (the
   position in the list), and so is the "decisions made" count on the intermission cards:
   ```js
   { id: "short-name", date: "2026-12-09", act: "build", area: "product",
     call: "The decision, in one line.",
     why: "Why you made it, in two or three sentences.",
     quote: "Optional: what you actually said.", scene: "optional-scene-id", booth: "optional (tech only)" },
   ```
   `area` is one of tech, product, client, team, money, handoff.
4. Finished an act? In `acts.js`, set its `status` to `"done"`, the next act's to `"now"`, and
   give it an `intermission` list of up to 4 real numbers:
   `{ value: 12, label: "sprints shipped", note: "optional small print" }`. `value` can be a
   number (it rolls up like a counter), `"decisions"` (counted from the Decisions list), or short
   text like `"7–8"`.
5. Screenshots and wireframes: add `fit: "contain"` to the image so it isn't cropped.
6. `npm run check-content`. It catches broken links between files, missing alt text, future dates,
   and **blocks client staff names and internal links** (list in `scripts/check-content.mjs`).
