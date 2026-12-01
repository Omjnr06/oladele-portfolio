import { show } from "./show.js";
import { acts } from "./acts.js";
import { scenes } from "./scenes.js";
import { cues as cueList } from "./cues.js";
import { booth } from "./booth.js";
import { cast, thanks } from "./cast.js";

// Cue numbers come from list order, so adding or moving a decision never needs renumbering.
const cues = cueList.map((c, i) => ({ ...c, number: i + 1 }));

export { show, acts, scenes, cues, booth, cast, thanks };

export const ROOMS = [
  { id: "lobby", name: "Lobby", label: "Start here" },
  { id: "stage", name: "Stage", label: "The story" },
  { id: "booth", name: "Booth", label: "Tech decisions" },
  { id: "prompt-book", name: "Prompt Book", label: "Every call I made" },
  { id: "green-room", name: "Green Room", label: "Behind the scenes" },
  { id: "curtain-call", name: "Curtain Call", label: "Credits & what's next" },
];

// Decisions made by the end of an act (the intermission card counts these, never a typed number).
export const decisionsThrough = (actId) => {
  const upTo = acts.findIndex((a) => a.id === actId);
  return cues.filter((c) => acts.findIndex((a) => a.id === c.act) <= upTo).length;
};

// An intermission stat's value: a number, a computed key ("decisions"), or text like "6–7".
export const statValue = (stat, actId) => (stat.value === "decisions" ? decisionsThrough(actId) : stat.value);

export const SCENE_TYPES = ["moment", "food", "timelapse", "team", "build", "decision", "client", "milestone"];

const ROOM_BY_TYPE = { moment: "green-room", food: "green-room", timelapse: "green-room", team: "green-room", build: "booth", decision: "prompt-book" };

// The extra room a scene shows up in (besides the Stage), or null.
export const roomFor = (scene) => scene.room ?? ROOM_BY_TYPE[scene.type] ?? null;

const byDate = (a, b) => a.date.localeCompare(b.date);

export const scenesByAct = (actId) => scenes.filter((s) => s.act === actId).sort(byDate);
export const scenesInRoom = (roomId) => scenes.filter((s) => roomFor(s) === roomId).sort(byDate);
export const latestScene = () => [...scenes].sort(byDate).at(-1);
export const currentAct = () => acts.find((a) => a.id === show.nowPlaying.act);
export const cuesFor = (boothId) => cues.filter((c) => c.booth === boothId);
