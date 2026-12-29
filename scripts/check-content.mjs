import { existsSync } from "node:fs";
import { join } from "node:path";
import { profile } from "../src/content/profile.js";
import { gallery } from "../src/content/gallery.js";
import { contact } from "../src/content/contact.js";
import { projects } from "../src/content/projects.js";
import { skills, experience, resumeProjects, education } from "../src/content/resume.js";
import { caseStudies } from "../src/content/caseStudies/index.js";
import { searchAliases } from "../src/content/searchAliases.js";
import { show, acts, scenes, cues, booth, cast, greenRoom, SCENE_TYPES } from "../src/content/grandTheatre/index.js";
import { emissionsCaseStudy } from "../src/content/grandTheatre/caseStudy.js";

const BLOCK_TYPES = ["heading", "text", "tags", "points", "schema", "video", "screens", "compare", "image", "figure", "flow", "note", "link", "resources", "themeDemo", "log"];
const ICONS = ["email", "linkedin", "github", "devpost", "instagram", "x"];
const SHOWCASES = ["vault-safe-to-spend", "grind-live"];
const COLOR = /^(accent|accent-2|ok|warn|err|muted|fg|#[0-9a-fA-F]{6})$/;
const ID = /^[a-z0-9][a-z0-9-]*$/;

const errors = [];
const fail = (path, msg) => errors.push(`${path} ${msg}`);

const str = (v, path, { optional = false } = {}) => {
  if (v === undefined && optional) return;
  if (typeof v !== "string" || !v.trim()) fail(path, "must be a non-empty string");
};
const list = (v, path, { min = 1 } = {}) => {
  if (!Array.isArray(v)) return fail(path, "must be a list"), false;
  if (v.length < min) fail(path, `needs at least ${min} item${min === 1 ? "" : "s"}`);
  return true;
};
const strings = (v, path) => list(v, path) && v.forEach((s, i) => str(s, `${path}[${i}]`));
const color = (v, path) => {
  if (typeof v !== "string" || !COLOR.test(v)) fail(path, `must be a colour token (accent, accent-2, ok, warn, err) or a #rrggbb hex, got ${JSON.stringify(v)}`);
};
const asset = (v, path) => {
  str(v, path);
  if (typeof v !== "string") return;
  if (!v.startsWith("/") && !/^https?:\/\//.test(v)) fail(path, `must start with / (a file in /public, like /assets/theatre/x-1920.webp), got ${JSON.stringify(v)}`);
  else if (v.startsWith("/") && !existsSync(join("public", v.split(/[?#]/)[0]))) fail(path, `points to ${v}, which is not in /public`);
};
const href = (v, path) => {
  str(v, path);
  if (typeof v === "string" && !/^(https?:|mailto:|\/)/.test(v)) fail(path, `must start with https://, mailto: or /, got ${JSON.stringify(v)}`);
  if (typeof v === "string" && v.startsWith("/assets/")) asset(v, path);
};
const uniqueIds = (items, path) => {
  const seen = new Set();
  items.forEach((it, i) => {
    if (typeof it?.id !== "string" || !ID.test(it.id)) fail(`${path}[${i}].id`, "must be lowercase-with-dashes (it's used for links and Ask Junior citations)");
    else if (seen.has(it.id)) fail(`${path}[${i}].id`, `"${it.id}" is used twice`);
    seen.add(it.id);
  });
};

str(profile.firstName, "profile.firstName");
str(profile.lastName, "profile.lastName");
str(profile.title, "profile.title");
str(profile.status, "profile.status");
str(profile.now, "profile.now", { optional: true });
str(profile.course, "profile.course", { optional: true });
if (profile.marginNotes !== undefined) {
  if (typeof profile.marginNotes !== "object" || profile.marginNotes === null) fail("profile.marginNotes", "must be an object like { home: \"...\" }");
  else Object.entries(profile.marginNotes).forEach(([k, v]) => str(v, `profile.marginNotes.${k}`));
}
list(profile.intro, "profile.intro") && profile.intro.forEach((p, i) => str(p.text, `profile.intro[${i}].text`));
asset(profile.resumePdf?.href, "profile.resumePdf.href");

list(gallery, "gallery") && uniqueIds(gallery, "gallery");
gallery.forEach((g, i) => asset(g.src, `gallery[${i}].src`));

list(contact, "contact") && uniqueIds(contact, "contact");
contact.forEach((c, i) => {
  str(c.label, `contact[${i}].label`);
  href(c.href, `contact[${i}].href`);
  if (!ICONS.includes(c.icon)) fail(`contact[${i}].icon`, `must be one of ${ICONS.join(", ")}`);
});

const caseSlugs = new Set(caseStudies.map((c) => c.slug));
const projectIds = new Set(projects.map((p) => p.id));

list(projects, "projects") && uniqueIds(projects, "projects");
projects.forEach((p, i) => {
  if (p.highlight !== undefined) str(p.tagline, `projects[${i}].tagline`);
  const at = `projects[${i}]`;
  str(p.code, `${at}.code`);
  str(p.title, `${at}.title`);
  strings(p.categories, `${at}.categories`);
  strings(p.stack, `${at}.stack`);
  if (p.hackathon !== undefined && typeof p.hackathon !== "boolean") fail(`${at}.hackathon`, "must be true or false");
  if (p.tag !== undefined && !["shipped", "live users"].includes(p.tag)) fail(`${at}.tag`, 'must be "shipped" or "live users"');
  str(p.summary, `${at}.summary`);
  if (p.caseStudy !== undefined && !caseSlugs.has(p.caseStudy)) fail(`${at}.caseStudy`, `"${p.caseStudy}" has no matching case study in src/content/caseStudies`);
  if (typeof p.links !== "object" || p.links === null) fail(`${at}.links`, "must be an object (use {} if there are none)");
  else Object.entries(p.links).forEach(([k, v]) => href(v, `${at}.links.${k}`));
  if (!p.media || (!p.media.image && !p.media.video)) fail(`${at}.media`, "needs an image or a video");
  else {
    if (p.media.image) asset(p.media.image, `${at}.media.image`);
    if (p.media.video) asset(p.media.video, `${at}.media.video`);
    if (p.media.poster !== undefined) asset(p.media.poster, `${at}.media.poster`);
    if (p.media.loop !== undefined) {
      asset(p.media.loop, `${at}.media.loop`);
      if (!p.media.video) fail(`${at}.media.loop`, "needs a video to loop from");
    }
    if (p.media.fit && !["cover", "contain"].includes(p.media.fit)) fail(`${at}.media.fit`, 'must be "cover" or "contain"');
    if (p.media.orientation && p.media.orientation !== "portrait") fail(`${at}.media.orientation`, 'can only be "portrait" (leave it out for landscape)');
    if (p.media.reel !== undefined && (p.media.reel !== true || !p.media.image)) fail(`${at}.media.reel`, "must be true, with an image as the still");
  }
  if (p.featured !== undefined && !(Number.isInteger(p.featured) && p.featured > 0)) fail(`${at}.featured`, "must be a positive whole number (1 shows first)");
});

uniqueIds(skills, "skills");
skills.forEach((s, i) => {
  str(s.category, `skills[${i}].category`);
  strings(s.items, `skills[${i}].items`);
});

for (const [name, items] of [["experience", experience], ["resumeProjects", resumeProjects], ["education", education]]) {
  list(items, name) && uniqueIds(items, name);
}
experience.forEach((e, i) => {
  for (const k of ["role", "company", "date", "location"]) str(e[k], `experience[${i}].${k}`);
  if (e.highlight !== undefined) str(e.summary, `experience[${i}].summary`);
  if (e.logo !== undefined) asset(e.logo, `experience[${i}].logo`);
  strings(e.points, `experience[${i}].points`);
  if (e.project !== undefined && !projectIds.has(e.project)) fail(`experience[${i}].project`, `"${e.project}" is not a project id`);
});
resumeProjects.forEach((p, i) => {
  for (const k of ["title", "stack", "date"]) str(p[k], `resumeProjects[${i}].${k}`);
  strings(p.points, `resumeProjects[${i}].points`);
  if (p.project !== undefined && !projectIds.has(p.project)) fail(`resumeProjects[${i}].project`, `"${p.project}" is not a project id`);
});
education.forEach((e, i) => {
  for (const k of ["degree", "school", "date", "details"]) str(e[k], `education[${i}].${k}`);
});

function block(b, at) {
  if (!BLOCK_TYPES.includes(b?.type)) return fail(`${at}.type`, `must be one of ${BLOCK_TYPES.join(", ")}, got ${JSON.stringify(b?.type)}`);
  switch (b.type) {
    case "heading":
      str(b.text, `${at}.text`);
      color(b.color, `${at}.color`);
      break;
    case "text":
      str(b.body, `${at}.body`);
      if (b.variant !== undefined && !["lead", "light"].includes(b.variant)) fail(`${at}.variant`, 'must be "lead" or "light" (or left out)');
      break;
    case "tags":
      strings(b.items, `${at}.items`);
      break;
    case "points":
      if (!["accent", "neutral", "warn"].includes(b.tone)) fail(`${at}.tone`, 'must be "accent", "neutral" or "warn"');
      list(b.items, `${at}.items`) && b.items.forEach((it, j) => {
        str(it.title, `${at}.items[${j}].title`);
        str(it.body, `${at}.items[${j}].body`);
      });
      break;
    case "schema":
      list(b.groups, `${at}.groups`) && b.groups.forEach((g, j) => {
        str(g.name, `${at}.groups[${j}].name`);
        str(g.note, `${at}.groups[${j}].note`, { optional: true });
        list(g.tables, `${at}.groups[${j}].tables`) && g.tables.forEach((t, k) => {
          str(t.name, `${at}.groups[${j}].tables[${k}].name`);
          list(t.cols, `${at}.groups[${j}].tables[${k}].cols`) && t.cols.forEach((c, m) => {
            if (!Array.isArray(c) || c.length !== 2) fail(`${at}.groups[${j}].tables[${k}].cols[${m}]`, 'must be ["column", "type"]');
          });
        });
      });
      break;
    case "video":
      asset(b.src, `${at}.src`);
      str(b.caption, `${at}.caption`);
      break;
    case "screens":
    case "compare":
      list(b.items, `${at}.items`) && b.items.forEach((it, j) => {
        asset(it.src, `${at}.items[${j}].src`);
        str(it.label, `${at}.items[${j}].label`);
      });
      break;
    case "image":
    case "figure":
      asset(b.src, `${at}.src`);
      str(b.alt, `${at}.alt`);
      if (b.size !== undefined && b.size !== "sm") fail(`${at}.size`, 'can only be "sm" (leave it out for full width)');
      break;
    case "flow":
      list(b.steps, `${at}.steps`, { min: 2 }) && b.steps.forEach((s, j) => {
        str(s.label, `${at}.steps[${j}].label`);
        color(s.color, `${at}.steps[${j}].color`);
      });
      if (Array.isArray(b.steps) && b.steps.length > 5) fail(`${at}.steps`, "can have at most 5 steps");
      break;
    case "note":
      str(b.body, `${at}.body`);
      break;
    case "link":
      str(b.label, `${at}.label`);
      href(b.href, `${at}.href`);
      break;
    case "resources":
      list(b.items, `${at}.items`) && b.items.forEach((it, j) => {
        str(it.label, `${at}.items[${j}].label`);
        if (it.href) href(it.href, `${at}.items[${j}].href`);
        else str(it.value, `${at}.items[${j}].value`);
      });
      break;
    case "log":
      list(b.entries, `${at}.entries`) &&
        b.entries.forEach((e, j) => {
          for (const k of ["hash", "repo", "date", "title", "body"]) str(e[k], `${at}.entries[${j}].${k}`);
          if (e.code !== undefined) str(e.code, `${at}.entries[${j}].code`);
        });
      break;
    case "themeDemo":
      if (!b.themes || typeof b.themes !== "object" || !Object.keys(b.themes).length) fail(`${at}.themes`, "needs at least one theme");
      break;
  }
}

function checkStudy(c, at, page) {
  if (!ID.test(c.slug ?? "")) fail(`${at}.slug`, "must be lowercase-with-dashes");
  if (c.id !== c.slug) fail(`${at}.id`, "must match the slug");
  if (!existsSync(page)) fail(`${at}.slug`, `needs a page at ${page} (copy an existing one and change the slug)`);
  if (c.project !== undefined && !projectIds.has(c.project)) fail(`${at}.project`, `"${c.project}" is not a project id`);
  for (const k of ["title", "kicker", "summary"]) str(c[k], `${at}.${k}`);
  if (c.marginNote !== undefined) str(c.marginNote, `${at}.marginNote`);
  str(c.badge?.label, `${at}.badge.label`);
  color(c.badge?.color, `${at}.badge.color`);
  if (c.showcase !== undefined && !SHOWCASES.includes(c.showcase)) fail(`${at}.showcase`, `must be one of ${SHOWCASES.join(", ")}`);
  c.actions?.forEach((a, j) => {
    str(a.label, `${at}.actions[${j}].label`);
    href(a.href, `${at}.actions[${j}].href`);
  });
  str(c.modern?.file, `${at}.modern.file`);
  str(c.modern?.prompt, `${at}.modern.prompt`);
  list(c.sections, `${at}.sections`) && uniqueIds(c.sections, `${at}.sections`);
  c.sections?.forEach((s, j) => {
    str(s.label, `${at}.sections[${j}].label`);
    list(s.blocks, `${at}.sections[${j}].blocks`) && s.blocks.forEach((b, k) => block(b, `${at}.sections[${j}].blocks[${k}]`));
  });
}
caseStudies.forEach((c, i) => checkStudy(c, `caseStudies.${c?.slug ?? i}`, join("src/app/projects", c.slug ?? "", "page.js")));

// Grand Theatre show (src/content/grandTheatre). See README "Posting a Grand Theatre update".
{
  const G = "grandTheatre";
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const today = new Date().toISOString().slice(0, 10);
  const date = (v, path) => {
    if (typeof v !== "string" || !DATE.test(v) || Number.isNaN(Date.parse(v))) return fail(path, `must be a date like "2026-11-20", got ${JSON.stringify(v)}`);
    if (v > today) fail(path, `is in the future (${v})`);
  };
  const actIds = new Set(acts.map((a) => a.id));
  const cueIds = new Set(cues.map((c) => c.id));
  const boothIds = new Set(booth.map((b) => b.id));
  const sceneIds = new Set(scenes.map((s) => s.id));
  const ref = (v, ids, path, what) => {
    if (v !== undefined && !ids.has(v)) fail(path, `"${v}" is not an id in ${what}`);
  };
  const actRef = (v, path) => {
    if (!actIds.has(v)) fail(path, `must be one of ${[...actIds].join(", ")}`);
  };
  const media = (m, path) => {
    if (m?.kind === "image") {
      asset(m.src, `${path}.src`);
      str(m.alt, `${path}.alt`);
      if (m.fit !== undefined && m.fit !== "contain") fail(`${path}.fit`, 'can only be "contain" (leave it out to crop to fill)');
    } else if (m?.kind === "video") {
      asset(m.poster, `${path}.poster`);
      asset(m.loop, `${path}.loop`);
      str(m.caption, `${path}.caption`);
      if (m.full !== undefined && !/^https:\/\/[a-z0-9]+\.supabase\.co\//.test(m.full)) fail(`${path}.full`, "must be a Supabase link (full videos never go in /public)");
    } else fail(`${path}.kind`, 'must be "image" or "video"');
  };

  str(show.title, `${G}.show.title`);
  str(show.pitch, `${G}.show.pitch`);
  if (typeof show.published !== "boolean") fail(`${G}.show.published`, "must be true or false");
  if (show.slug !== emissionsCaseStudy.slug) fail(`${G}.show.slug`, "must match the formal case study slug");
  actRef(show.nowPlaying?.act, `${G}.show.nowPlaying.act`);
  str(show.nowPlaying?.label, `${G}.show.nowPlaying.label`);
  if (!DATE.test(show.openingNight ?? "")) fail(`${G}.show.openingNight`, 'must be a date like "2027-04-01"');
  show.socials?.forEach((s, i) => href(s.href, `${G}.show.socials[${i}].href`));

  list(acts, `${G}.acts`) && uniqueIds(acts, `${G}.acts`);
  acts.forEach((a, i) => {
    for (const k of ["number", "title", "dates", "line"]) str(a[k], `${G}.acts[${i}].${k}`);
    if (!["work", "cool", "warm", "show"].includes(a.light)) fail(`${G}.acts[${i}].light`, "must be work, cool, warm or show");
    if (!["done", "now", "next"].includes(a.status)) fail(`${G}.acts[${i}].status`, "must be done, now or next");
    if (a.intermission !== undefined) {
      list(a.intermission, `${G}.acts[${i}].intermission`) && a.intermission.forEach((st, j) => {
        const at = `${G}.acts[${i}].intermission[${j}]`;
        const v = st.value;
        if (!(typeof v === "number" && v >= 0) && v !== "decisions" && !(typeof v === "string" && v.trim())) fail(`${at}.value`, 'must be a number, "decisions", or short text like "7–8"');
        str(st.label, `${at}.label`);
        str(st.note, `${at}.note`, { optional: true });
      });
      if (a.intermission.length > 4) fail(`${G}.acts[${i}].intermission`, "has more than 4 stats (keep the card to 4)");
    }
  });
  if (acts.filter((a) => a.status === "now").length !== 1) fail(`${G}.acts`, "needs exactly one act with status now");

  list(scenes, `${G}.scenes`) && uniqueIds(scenes, `${G}.scenes`);
  scenes.forEach((s, i) => {
    const at = `${G}.scenes.${s.id ?? i}`;
    date(s.date, `${at}.date`);
    actRef(s.act, `${at}.act`);
    if (!SCENE_TYPES.includes(s.type)) fail(`${at}.type`, `must be one of ${SCENE_TYPES.join(", ")}`);
    str(s.title, `${at}.title`);
    str(s.line, `${at}.line`);
    ref(s.cue, cueIds, `${at}.cue`, "cues.js");
    ref(s.booth, boothIds, `${at}.booth`, "booth.js");
    if (s.type === "decision" && !s.cue) fail(`${at}.cue`, "a decision scene needs a cue");
    if (s.type === "build" && !s.booth) fail(`${at}.booth`, "a build scene needs a booth exhibit");
    if (s.onStage !== undefined && s.onStage !== false) fail(`${at}.onStage`, "can only be false (leave it out to show the scene)");
    if (s.room !== undefined && !["green-room", "booth", "decisions"].includes(s.room)) fail(`${at}.room`, "must be green-room, booth or decisions");
    s.media?.forEach((m, j) => media(m, `${at}.media[${j}]`));
    if (s.more !== undefined) {
      str(s.more.body, `${at}.more.body`);
      s.more.media?.forEach((m, j) => media(m, `${at}.more.media[${j}]`));
    }
  });

  list(cues, `${G}.cues`) && uniqueIds(cues, `${G}.cues`);
  cues.forEach((c, i) => {
    const at = `${G}.cues.${c.id ?? i}`;
    date(c.date, `${at}.date`);
    actRef(c.act, `${at}.act`);
    if (!["tech", "product", "client", "team", "money", "handoff"].includes(c.area)) fail(`${at}.area`, "must be tech, product, client, team, money or handoff");
    str(c.call, `${at}.call`);
    str(c.why, `${at}.why`);
    ref(c.scene, sceneIds, `${at}.scene`, "scenes.js");
    ref(c.booth, boothIds, `${at}.booth`, "booth.js");
  });

  list(booth, `${G}.booth`) && uniqueIds(booth, `${G}.booth`);
  booth.forEach((b, i) => {
    for (const k of ["label", "title", "body"]) str(b[k], `${G}.booth[${i}].${k}`);
    list(b.cues, `${G}.booth[${i}].cues`) && b.cues.forEach((id, j) => ref(id, cueIds, `${G}.booth[${i}].cues[${j}]`, "cues.js"));
    // Every fader draws a diagram; each kind needs its own fields.
    const d = b.diagram, at = `${G}.booth[${i}].diagram`;
    if (!d || typeof d !== "object") return fail(at, "is required (what the panel draws)");
    if (d.kind === "flow") {
      list(d.stages, `${at}.stages`) && d.stages.forEach((s, j) => {
        str(s.name, `${at}.stages[${j}].name`);
        if (!s.items && !s.ladder) fail(`${at}.stages[${j}]`, "needs items or ladder");
        if (s.items) strings(s.items, `${at}.stages[${j}].items`);
        if (s.ladder) strings(s.ladder, `${at}.stages[${j}].ladder`);
      });
    } else if (d.kind === "stack") {
      list(d.layers, `${at}.layers`) && d.layers.forEach((l, j) => ["name", "tech", "note"].forEach((k) => str(l[k], `${at}.layers[${j}].${k}`)));
      str(d.side?.name, `${at}.side.name`); str(d.side?.tech, `${at}.side.tech`); str(d.wrap, `${at}.wrap`);
    } else if (d.kind === "confidence") {
      const TAGS = ["confirmed", "inferred", "default"];
      TAGS.forEach((t) => str(d.tags?.[t], `${at}.tags.${t}`));
      str(d.example?.title, `${at}.example.title`);
      list(d.example?.rows, `${at}.example.rows`) && d.example.rows.forEach((r, j) => {
        ["field", "value", "from"].forEach((k) => str(r[k], `${at}.example.rows[${j}].${k}`));
        if (!TAGS.includes(r.tag)) fail(`${at}.example.rows[${j}].tag`, `must be ${TAGS.join(" | ")}`);
      });
    } else if (d.kind === "schema") {
      list(d.versions, `${at}.versions`, { min: 2 }) && d.versions.forEach((v, j) => {
        ["id", "label", "caption"].forEach((k) => str(v[k], `${at}.versions[${j}].${k}`));
        if (!DATE.test(v.date ?? "")) fail(`${at}.versions[${j}].date`, "must be YYYY-MM-DD");
        list(v.groups, `${at}.versions[${j}].groups`) && v.groups.forEach((g, k) => { str(g.name, `${at}.versions[${j}].groups[${k}].name`); strings(g.tables, `${at}.versions[${j}].groups[${k}].tables`); });
      });
      strings(d.changes, `${at}.changes`);
    } else if (d.kind === "system") {
      str(d.heading, `${at}.heading`); str(d.outsideKey, `${at}.outsideKey`);
      str(d.outsideShort, `${at}.outsideShort`); str(d.scrollIntro, `${at}.scrollIntro`); str(d.idle, `${at}.idle`);
      const pt = (p, path, n = 2) => { if (!Array.isArray(p) || p.length !== n || p.some((v) => typeof v !== "number" || v < -5 || v > 105)) fail(path, `must be ${n} numbers in % of the drawing`); };
      const ICONS = ["website", "people", "envelope", "badge", "branch", "plane", "screen", "braces", "robot", "crates", "key", "pin", "chip", "cylinder", "bucket", "receipt"];
      const zoneIds = new Set();
      list(d.zones, `${at}.zones`) && d.zones.forEach((z, j) => {
        const zp = `${at}.zones[${j}]`;
        ["id", "label", "short", "key"].forEach((k) => str(z[k], `${zp}.${k}`));
        if (z.sub !== undefined) str(z.sub, `${zp}.sub`);
        pt(z.at, `${zp}.at`, 4); pt(z.p, `${zp}.p`, 4);
        zoneIds.add(`@${z.id}`);
      });
      const nodeIds = new Set();
      list(d.nodes, `${at}.nodes`) && d.nodes.forEach((n, j) => {
        const np = `${at}.nodes[${j}]`;
        ["id", "name", "short", "tech", "detail", "does"].forEach((k) => str(n[k], `${np}.${k}`));
        if (!ICONS.includes(n.icon)) fail(`${np}.icon`, `must be one of ${ICONS.join(", ")}`);
        if (nodeIds.has(n.id)) fail(`${np}.id`, `"${n.id}" is used twice`);
        nodeIds.add(n.id);
        pt(n.at, `${np}.at`); pt(n.p, `${np}.p`);
        if (n.was !== undefined) str(n.was, `${np}.was`);
      });
      const edgeIds = new Set();
      list(d.edges, `${at}.edges`) && d.edges.forEach((e, j) => {
        const ep = `${at}.edges[${j}]`;
        if (!nodeIds.has(e.from)) fail(`${ep}.from`, `"${e.from}" is not a piece`);
        if (!nodeIds.has(e.to) && !zoneIds.has(e.to)) fail(`${ep}.to`, `"${e.to}" is not a piece or a zone (@id)`);
        str(e.label, `${ep}.label`);
        for (const k of ["shift", "bend"]) if (e[k] !== undefined && typeof e[k] !== "number") fail(`${ep}.${k}`, "must be a number");
        edgeIds.add(`${e.from}>${e.to}`);
      });
      list(d.scroll, `${at}.scroll`) && d.scroll.forEach((id, j) => {
        if (!(d.journeys ?? []).some((jr) => jr.id === id)) fail(`${at}.scroll[${j}]`, `"${id}" is not a journey id`);
      });
      list(d.journeys, `${at}.journeys`) && d.journeys.forEach((jr, j) => {
        const jp = `${at}.journeys[${j}]`;
        str(jr.id, `${jp}.id`); str(jr.label, `${jp}.label`); str(jr.short, `${jp}.short`);
        if (jr.camera !== undefined && typeof jr.camera !== "boolean") fail(`${jp}.camera`, "must be true or false (the camera follows each step)");
        list(jr.steps, `${jp}.steps`) && jr.steps.forEach((s, k) => {
          str(s.text, `${jp}.steps[${k}].text`);
          list(s.edges, `${jp}.steps[${k}].edges`) && s.edges.forEach((id) => { if (!edgeIds.has(id)) fail(`${jp}.steps[${k}].edges`, `"${id}" is not an edge (from>to)`); });
        });
      });
      list(d.swaps, `${at}.swaps`) && d.swaps.forEach((s, j) => { str(s.from, `${at}.swaps[${j}].from`); str(s.to, `${at}.swaps[${j}].to`); });
      str(d.kept, `${at}.kept`);
    } else fail(`${at}.kind`, "must be flow | stack | confidence | schema | system");
  });

  list(cast, `${G}.cast`) && uniqueIds(cast, `${G}.cast`);
  cast.forEach((p, i) => {
    ["name", "role"].forEach((k) => str(p[k], `${G}.cast[${i}].${k}`));
    if (p.review !== undefined && (str(p.review, `${G}.cast[${i}].review`), p.review.split(/\s+/).length > 12)) fail(`${G}.cast[${i}].review`, "keep reviews short (12 words max)");
  });

  // The Green Room wall: one line per photo or clip, files must exist, words must be filled in.
  list(greenRoom, `${G}.greenRoom`) && uniqueIds(greenRoom, `${G}.greenRoom`);
  greenRoom.forEach((g, i) => {
    const at = `${G}.greenRoom[${i}]`;
    if (!DATE.test(g.date ?? "")) fail(`${at}.date`, "must be YYYY-MM-DD");
    else if (g.date > today) fail(`${at}.date`, "is in the future");
    for (const k of ["alt", "caption"]) {
      str(g[k], `${at}.${k}`);
      if (/TODO/.test(g[k] ?? "")) fail(`${at}.${k}`, "still says TODO");
    }
    if (g.kind === "photo") asset(g.src, `${at}.src`);
    else if (g.kind === "clip") { asset(g.poster, `${at}.poster`); asset(g.loop, `${at}.loop`); }
    else fail(`${at}.kind`, 'must be "photo" or "clip"');
    if (g.tag !== undefined && !["team", "food", "work", "client"].includes(g.tag)) fail(`${at}.tag`, "must be team | food | work | client");
  });
  if (show.teamPhoto !== undefined && !greenRoom.some((g) => g.id === show.teamPhoto && g.kind === "photo")) fail(`${G}.show.teamPhoto`, "must be the id of a photo in greenRoom.js");

  checkStudy(emissionsCaseStudy, `${G}.caseStudy`, join("src/app/projects", emissionsCaseStudy.slug, "case-study", "page.js"));

  // Privacy: client staff are never named and internal links never ship. Add to this list freely.
  const BLOCKED = [/\bBen\b/, /\bPaul\b/, /\bBarb\b/, /\bPeter\b/, /\bWhang\b/, /Fujimoto/i, /UWO-TSI/i, /figma\.com/i, /drive\.google/i, /discord\.(gg|com)/i, /neon\.tech/i, /clerk\.(accounts|com)/i, /@grandtheatre\.com/i];
  const text = JSON.stringify({ show, acts, scenes, cues, booth, cast, greenRoom, emissionsCaseStudy });
  BLOCKED.forEach((re) => {
    const hit = text.match(re);
    if (hit) fail(G, `contains "${hit[0]}", which must never be published (client staff names and internal links are blocked)`);
  });
}

for (const [name, items] of [["projects", projects], ["experience", experience]]) {
  const marks = items.filter((x) => x.highlight !== undefined);
  marks.forEach((x) => {
    if (!Number.isInteger(x.highlight) || x.highlight < 1 || x.highlight > 3) fail(`${name}.${x.id}.highlight`, "must be 1, 2 or 3 (its position on the home page)");
  });
  const seen = new Set();
  marks.forEach((x) => {
    if (seen.has(x.highlight)) fail(`${name}.${x.id}.highlight`, `${x.highlight} is used twice; each position can only hold one`);
    seen.add(x.highlight);
  });
}
str(profile.openTo, "profile.openTo");
strings(profile.locations, "profile.locations");
if (profile.musicRole !== undefined && !experience.some((e) => e.id === profile.musicRole)) fail("profile.musicRole", `"${profile.musicRole}" is not an id in resume.js experience`);

uniqueIds(searchAliases, "searchAliases");
const aliasSeen = new Map();
searchAliases.forEach((g, i) => {
  const at = `searchAliases[${i}]`;
  if (list(g.words, `${at}.words`, { min: 2 })) {
    g.words.forEach((w, j) => {
      if (typeof w !== "string" || w !== w.toLowerCase() || !w.trim()) return fail(`${at}.words[${j}]`, "must be a lowercase word or phrase");
      if (aliasSeen.has(w)) fail(`${at}.words[${j}]`, `"${w}" is already in ${aliasSeen.get(w)} (a word can only be in one group)`);
      aliasSeen.set(w, g.id);
    });
  }
});

if (errors.length) {
  console.error(`\ncheck-content found ${errors.length} problem${errors.length === 1 ? "" : "s"} in src/content:\n`);
  errors.forEach((e) => console.error(`  - ${e}`));
  console.error("\nSee src/content/README.md for the shape of each file.\n");
  process.exit(1);
}
console.log(`check-content: OK (${projects.length} projects, ${caseStudies.length} case studies, ${scenes.length} theatre scenes, ${cues.length} cues, ${gallery.length} photos, ${experience.length} roles)`);
