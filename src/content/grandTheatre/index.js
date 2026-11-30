import { show } from "./show.js";
import { acts } from "./acts.js";
import { scenes } from "./scenes.js";
import { cues } from "./cues.js";
import { booth } from "./booth.js";
import { cast, thanks } from "./cast.js";

export { show, acts, scenes, cues, booth, cast, thanks };

export const ROOMS = [
  { id: "lobby", name: "Lobby", label: "Start here" },
  { id: "stage", name: "Stage", label: "The story" },
  { id: "booth", name: "Booth", label: "Tech decisions" },
  { id: "prompt-book", name: "Prompt Book", label: "Every call I made" },
  { id: "green-room", name: "Green Room", label: "Behind the scenes" },
  { id: "curtain-call", name: "Curtain Call", label: "Credits & what's next" },
];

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
