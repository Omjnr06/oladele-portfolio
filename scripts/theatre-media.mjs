// Turns raw photos and clips into web-ready files for the Grand Theatre show.
//
//   npm run theatre-media -- --from "<folder>"              every photo/clip in a folder
//   npm run theatre-media -- --from "<folder>" a.jpg b.MP4   only these files
//   options: --start 12          (clips: seconds in where the loop starts, default 0)
//            --crop               (clips: trim black bars, e.g. a phone recording of a letterboxed video)
//            --cut 2.4-3.3,5.5-6  (clips: drop these stretches, e.g. where the phone tipped over)
//            --out <dir>          (default public/assets/theatre)
//
// Photos  -> <name>-640.webp, -1280.webp, -1920.webp   (metadata incl. GPS stripped)
// Clips   -> <name>-loop.mp4 (up to 8 s, 720p, no audio) + <name>-poster.jpg taken from the loop.
//            The original is never copied.
// Prints ready-to-paste lines for the Green Room wall (greenRoom.js) and for a Stage scene's
// `media`, and fails if anything is over budget.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";

const BUDGET = { image1920: 250 * 1024, poster: 120 * 1024, loop: 1.5 * 1024 * 1024, folder: 40 * 1024 * 1024 };
const WIDTHS = [640, 1280, 1920];
const PHOTO = /\.(jpe?g|png|heic|heif|webp|tiff?)$/i;
const CLIP = /\.(mp4|mov|m4v|webm)$/i;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const FROM = opt("from");
const OUT = opt("out", join("public", "assets", "theatre"));
const START = opt("start", "0");
const CROP = args.includes("--crop");
const CUT = (opt("cut", "") || "").split(",").filter(Boolean).map((r) => r.split("-").map(Number)).filter(([a, b]) => b > a);
const flagValues = new Set(["--from", "--out", "--start", "--cut"].flatMap((f) => (args.includes(f) ? [args[args.indexOf(f) + 1]] : [])));
const ONLY = args.filter((a) => !a.startsWith("--") && !flagValues.has(a));

if (!FROM || !existsSync(FROM)) {
  console.error('Usage: npm run theatre-media -- --from "<folder with photos/clips>" [file names...]');
  process.exit(1);
}
if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0) {
  console.error("ffmpeg not found. Install it with: winget install ffmpeg");
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const slug = (f) => basename(f, extname(f)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const kb = (b) => `${Math.round(b / 1024)} KB`;
const web = (file) => "/" + join(OUT, file).replace(/\\/g, "/").replace(/^public\//, "");
const ffmpeg = (a) => spawnSync("ffmpeg", ["-v", "error", "-y", ...a], { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" });
const duration = (file) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout) || 0;
// Black bars: ffmpeg's cropdetect over the first few seconds; its last answer is the steadiest.
const cropOf = (file) => {
  const r = spawnSync("ffmpeg", ["-t", "3", "-i", file, "-vf", "cropdetect=24:2:0", "-f", "null", "-"], { encoding: "utf8" });
  return (r.stderr.match(/crop=\d+:\d+:\d+:\d+/g) || []).pop() ?? null;
};
const today = new Date().toISOString().slice(0, 10);

// ffmpeg can't stitch iPhone HEIC tile grids, so HEIC goes through Python (pip install pillow-heif) to a PNG first.
const HEIC_TO_PNG = "import sys, pillow_heif; from PIL import Image, ImageOps; pillow_heif.register_heif_opener(); ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB').save(sys.argv[2])";
function decodable(input) {
  if (!/\.(heic|heif)$/i.test(input)) return { path: input };
  const png = join(tmpdir(), `theatre-${Date.now()}.png`);
  const r = spawnSync("python", ["-c", HEIC_TO_PNG, input, png], { encoding: "utf8" });
  if (r.status !== 0) return { error: "HEIC needs Python with pillow-heif (pip install pillow-heif), or export it as JPG" };
  return { path: png, temp: true };
}

const files = readdirSync(FROM).filter((f) => (PHOTO.test(f) || CLIP.test(f)) && (!ONLY.length || ONLY.includes(f)));
if (!files.length) {
  console.error("No photos or clips found (check the names you passed).");
  process.exit(1);
}

const problems = [];
const scene = [];
const wall = [];
for (const f of files) {
  const input = join(FROM, f);
  const name = slug(f);
  process.stdout.write(`${f} ... `);
  if (PHOTO.test(f)) {
    const src = decodable(input);
    if (src.error) {
      problems.push(`${f}: ${src.error}`);
      console.log("skipped");
      continue;
    }
    for (const w of WIDTHS) {
      const out = join(OUT, `${name}-${w}.webp`);
      const r = ffmpeg(["-i", src.path, "-map_metadata", "-1", "-frames:v", "1", "-vf", `scale='min(${w},iw)':-2`, "-c:v", "libwebp", "-quality", "75", out]);
      if (r.status !== 0) {
        problems.push(`${f}: could not convert (${r.stderr.trim().split("\n").pop()})`);
        break;
      }
      if (w === 1920 && statSync(out).size > BUDGET.image1920) problems.push(`${f}: ${kb(statSync(out).size)} at 1920 px (budget ${kb(BUDGET.image1920)})`);
    }
    if (src.temp) rmSync(src.path, { force: true });
    const src1920 = web(`${name}-1920.webp`);
    scene.push(`{ kind: "image", src: "${src1920}", alt: "TODO describe the photo" },`);
    wall.push(`{ id: "${name}", date: "${today}", kind: "photo", src: "${src1920}", alt: "TODO describe the photo", caption: "TODO a short line" },`);
  } else {
    const poster = join(OUT, `${name}-poster.jpg`);
    const loop = join(OUT, `${name}-loop.mp4`);
    const len = duration(input);
    const start = Math.min(Number(START), Math.max(0, len - 1));
    if (len < 3) problems.push(`${f}: only ${len.toFixed(1)} s long, too short for a loop`);
    const crop = CROP ? cropOf(input) : null;
    if (CROP && !crop) problems.push(`${f}: --crop found no black bars to trim`);
    const vf = [
      crop,
      CUT.length ? `select='not(${CUT.map(([a, b]) => `between(t,${a},${b})`).join("+")})',setpts=N/FRAME_RATE/TB` : null,
      "scale=-2:'min(720,ih)'",
    ].filter(Boolean).join(",");
    const l = ffmpeg(["-ss", String(start), "-i", input, "-map_metadata", "-1", "-an", "-vf", vf, "-t", "8", "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-crf", "28", "-preset", "slow", "-movflags", "+faststart", loop]);
    const p = l.status === 0 ? ffmpeg(["-ss", String(Math.min(1, duration(loop) / 2)), "-i", loop, "-frames:v", "1", "-q:v", "5", poster]) : l;
    if (p.status !== 0 || l.status !== 0) {
      problems.push(`${f}: ffmpeg failed (${(l.stderr || p.stderr).trim().split("\n").pop()})`);
    } else {
      if (statSync(poster).size > BUDGET.poster) problems.push(`${f}: poster is ${kb(statSync(poster).size)} (budget ${kb(BUDGET.poster)})`);
      if (statSync(loop).size > BUDGET.loop) problems.push(`${f}: loop is ${kb(statSync(loop).size)} (budget ${kb(BUDGET.loop)}). Try a calmer --start point.`);
    }
    scene.push(`{ kind: "video", poster: "${web(`${name}-poster.jpg`)}", loop: "${web(`${name}-loop.mp4`)}", caption: "TODO" },`);
    wall.push(`{ id: "${name}", date: "${today}", kind: "clip", poster: "${web(`${name}-poster.jpg`)}", loop: "${web(`${name}-loop.mp4`)}", alt: "TODO describe the clip", caption: "TODO a short line" },`);
  }
  console.log("done");
}

const folderSize = readdirSync(OUT).reduce((n, f) => n + statSync(join(OUT, f)).size, 0);
if (folderSize > BUDGET.folder) problems.push(`${OUT} is ${Math.round(folderSize / 1048576)} MB (budget ${BUDGET.folder / 1048576} MB). Retire older clips first.`);

console.log(`\nFor the Green Room wall, paste into src/content/grandTheatre/greenRoom.js (fix the date, fill in the TODOs):\n\n  ${wall.join("\n  ")}\n`);
console.log(`Or for a Stage scene, paste into its media list:\n\nmedia: [\n  ${scene.join("\n  ")}\n],\n`);
console.log(`${OUT} is now ${Math.round(folderSize / 1048576)} MB of ${BUDGET.folder / 1048576} MB.`);
if (problems.length) {
  console.error(`\n${problems.length} problem${problems.length === 1 ? "" : "s"}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
