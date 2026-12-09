import { caseStudies } from "@/content/caseStudies";
import { show } from "@/content/grandTheatre/show.js";
import { NAME } from "@/lib/grind/brand";

export const APPS = {
  resume: { title: "Resume", icon: "doc", path: "/resume", size: [940, 760] },
  projects: { title: "Projects", icon: "folder", path: "/?app=projects", size: [960, 640] },
  music: { title: "Music", icon: "music", path: "/music", size: [1000, 660] },
  gallery: { title: "Gallery", icon: "photo", path: "/?app=gallery", size: [980, 700] },
  contact: { title: "Contact", icon: "mail", path: "/?app=contact", size: [880, 580] },
  grind: { title: NAME, icon: "chart", path: "/grind/board", size: [1100, 700] },
  home: { title: "About Oladele", icon: "user", path: "/", size: [820, 620] },
  personalize: { title: "Personalize", icon: "brush", path: "/?app=personalize", size: [820, 640] },
  recruiter: { title: "recruiter.exe", icon: "exe", path: "/?app=recruiter", size: [900, 700] },
  readme: { title: "readme.txt - Notepad", label: "readme.txt", icon: "notepad", path: "/?app=readme", size: [560, 560] },
  taskmgr: { title: "Task Manager", icon: "taskmgr", path: "/?app=taskmgr", size: [520, 560] },
  games: { title: "Games", icon: "games", path: "/?app=games", size: [640, 420] },
  sudoku: { title: "Sudoku", icon: "sudoku", path: "/?app=sudoku", size: [460, 600] },
  snake: { title: "Snake", icon: "snake", path: "/?app=snake", size: [560, 520] },
  player: { title: "VLC media player", icon: "cone", path: "/?app=player", size: [860, 560] },
  spotify: { title: "Spotify", icon: "spotify", path: "/?app=spotify", size: [440, 470] },
};

export const DESKTOP = ["recruiter", "resume", "projects", "music", "gallery", "contact", "grind", "home", "readme", "games"];
export const PINNED = ["recruiter", "resume", "projects", "music", "gallery", "contact", "grind"];
export const GAMES = ["sudoku", "snake"];
export const PLACES = [
  ["home", "resume", "projects"],
  ["gallery", "music", "games"],
  ["personalize", "taskmgr"],
];

export const HOT = {
  doc: "#3d8ff0",
  folder: "#f2b632",
  music: "#9a6cff",
  photo: "#3fa6ff",
  mail: "#3d8ff0",
  chart: "#4cc25d",
  user: "#ff8a3a",
  brush: "#3d8ff0",
  exe: "#ff9b3a",
  notepad: "#5fb0ff",
  taskmgr: "#4cc25d",
  games: "#f2b632",
  sudoku: "#3d8ff0",
  snake: "#4cc25d",
  cone: "#ff8a1a",
  spotify: "#1db954",
};

// The Grand Theatre show opens as itself (TheatreApp), maximised, with its formal write-up a tab away.
const isShow = (slug) => show.published && slug === show.slug;
export const STUDIES = caseStudies.map((c) => ({
  id: `case-${c.slug}`,
  title: c.title,
  icon: "doc",
  path: `/projects/${c.slug}`,
  size: [1040, 760],
  ...(isShow(c.slug) ? { theatre: true, startMax: true } : {}),
}));

const titleCase = (slug) => slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function appFor(href) {
  const url = new URL(href, location.origin);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const q = url.searchParams.get("app");
  if (path === "/" && q && APPS[q]) return { id: q, ...APPS[q], url: APPS[q].path };
  if (path === "/projects") return { id: "projects", ...APPS.projects, url: APPS.projects.path };
  // The Grind window is the board; /grind (the home page on the plain site) opens it too.
  if (path === "/grind") return { id: "grind", ...APPS.grind, url: APPS.grind.path };
  const study = STUDIES.find((s) => s.path === path || (s.theatre && `${s.path}/case-study` === path));
  if (study) return { ...study, url: path };
  const hit = Object.entries(APPS).find(([, a]) => a.path === path);
  if (hit) return { id: hit[0], ...hit[1], url: path };
  return { id: `page-${path}`, title: titleCase(path.slice(1).split("/").pop() || "Page"), icon: "doc", path, url: path };
}
