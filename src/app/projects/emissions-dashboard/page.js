import { show, acts, cues, booth, cast, thanks, greenRoom, ROOMS, scenesByAct, latestScene, currentAct, statValue } from "@/content/grandTheatre";
import Link from "next/link";
import { oswald, ubuntu } from "./_show/fonts";
import Intro from "./_show/Intro";
import ActsStage from "./_show/ActsStage";
import StageActs from "./_show/StageActs";
import RoomNav from "./_show/RoomNav";
import Booth from "./_show/Booth";
import Decisions from "./_show/Decisions";
import GreenRoom from "./_show/GreenRoom";
import HouseLights from "./_show/HouseLights";
import Masks from "./_show/Masks";
import EmbedBridge from "./_show/EmbedBridge";
import ShowGate from "./_show/ShowGate";
import "./_show/show.css";

// Lobby + curtain (Pass 1/1.5), the Stage (Pass 2), Tech (the Booth) and Decisions (Pass 3).
// Green Room (the wall) and Curtain Call (house lights up) are Pass 4.

const POWERUP = `try{if(!location.hash&&!navigator.webdriver&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("gt-sign")){document.documentElement.dataset.gtPowerup="";sessionStorage.setItem("gt-sign","1")}}catch(e){}`;

const fmt = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

// Rooms still being built say so, so the page can go live and keep growing.
const IN_REHEARSAL = new Set([]);

function RoomHead({ id, tight = false, children }) {
  const room = ROOMS.find((r) => r.id === id);
  return (
    <header className={tight ? "mb-6" : "mb-12"}>
      <p className="gt-kicker">{room.label}</p>
      <h2 className={`gt-display mt-3 font-semibold ${tight ? "text-[clamp(2.25rem,5vw,3.5rem)]" : "text-[clamp(2.5rem,7vw,5rem)]"}`}>{room.name}</h2>
      {IN_REHEARSAL.has(id) && <p className="gt-small mt-4">In rehearsal: this room is still being built.</p>}
      {children}
    </header>
  );
}

// A decision as the Stage and Booth show it: read in place, so nobody gets sent away mid-story.
const decisionOf = (id) => {
  const c = cues.find((x) => x.id === id);
  return { id: c.id, number: c.number, call: c.call, why: c.why, quote: c.quote ?? null };
};

// Plain, serialisable data for the Stage (client component).
function stageData() {
  const actsOut = acts.map(({ id, number, title, dates, line, light, status, intermission }) => ({
    id, number, title, dates, line, light, status,
    intermission: intermission?.map((st) => ({ ...st, value: statValue(st, id) })),
  }));
  const byAct = Object.fromEntries(acts.map((a) => [a.id, scenesByAct(a.id).map((sc) => ({
    id: sc.id, title: sc.title, line: sc.line, media: sc.media, more: sc.more,
    when: fmt(sc.date, { day: "numeric", month: "short", year: "numeric" }),
    decision: sc.cue ? decisionOf(sc.cue) : null,
  }))]));
  return { actsOut, byAct };
}

// The Booth gets its exhibits with their decisions resolved, so the client never imports content.
function boothData() {
  return booth.map(({ id, label, title, body, tags, diagram, cues: ids }) => ({
    id, label, title, body, tags, diagram,
    decisions: ids.map(decisionOf),
  }));
}

// The Decisions room: every cue, plus the act groups for its strip.
function decisionsData() {
  return cues.map((c) => ({
    id: c.id, number: c.number, call: c.call, why: c.why, quote: c.quote ?? null,
    booth: c.booth ?? null, area: c.area, when: fmt(c.date),
  }));
}
function decisionGroups() {
  return acts
    .map((a) => ({ act: a.number, ids: cues.filter((c) => c.act === a.id).map((c) => c.id) }))
    .filter((g) => g.ids.length);
}

export default function Page() {
  const latest = latestScene();
  const now = currentAct();
  const studyHref = `/projects/${show.slug}/case-study`;
  const { actsOut, byAct } = stageData();
  const wall = [...greenRoom].sort((a, b) => a.date.localeCompare(b.date)).map((g) => ({ ...g, when: fmt(g.date) }));
  const team = greenRoom.find((g) => g.id === show.teamPhoto);
  const curtainRoom = ROOMS.find((r) => r.id === "curtain-call");

  return (
    <ShowGate>
      <main className={`gt ${oswald.variable} ${ubuntu.variable} min-h-screen`}>
        {/* Arms the marquee power-up before first paint: fresh visit only, never on a deep link,
            with reduced motion or under automation. */}
        <script dangerouslySetInnerHTML={{ __html: POWERUP }} />
        <EmbedBridge />
        <Intro
          show={{ ...show, openingNightLabel: fmt(show.openingNight) }}
          latest={{ title: latest.title, when: fmt(latest.date) }}
          nowPlaying={`Act ${now.number} · ${show.nowPlaying.label}`}
        />

        <ActsStage acts={acts.map(({ id, light }) => ({ id, light }))}>
          <StageActs acts={actsOut} scenesByAct={byAct} decisionsTotal={cues.length} />
        </ActsStage>

        <section id="booth" className="mx-auto max-w-6xl px-4 pb-24 pt-32">
          <RoomHead id="booth" />
          <Booth exhibits={boothData()} />
        </section>

        {/* One screen: the title, the spotlight and the strip all fit, so arriving here shows a decision. */}
        <section id="decisions" className="gt-decisions-room mx-auto max-w-6xl border-t border-[var(--gt-line)] px-4">
          <RoomHead id="decisions" tight>
            <p className="gt-room-intro mt-2 max-w-prose leading-relaxed text-[var(--gt-text)]/80">
              Every call I&apos;ve made on this project, with the reason. {cues.length} so far: pick any number.
            </p>
          </RoomHead>
          <Decisions decisions={decisionsData()} groups={decisionGroups()} />
        </section>

        <section id="green-room" className="border-t border-[var(--gt-line)] pt-24">
          <div className="mx-auto max-w-6xl px-4">
            <RoomHead id="green-room">
              <p className="mt-4 max-w-prose leading-relaxed text-[var(--gt-text)]/80">
                Everything that doesn&apos;t make it into the story: the team, the long days, the photos.
              </p>
            </RoomHead>
          </div>
          <GreenRoom items={wall} />
        </section>

        <section id="curtain-call" className="pt-24">
          <HouseLights>
            <Masks className="gt-masks-call" title="Comedy and tragedy masks" />
            <p className="gt-kicker mt-8">{curtainRoom.label}</p>
            <h2 className="gt-display mt-3 text-[clamp(2.5rem,8vw,6rem)] font-semibold">{curtainRoom.name}</h2>
          </HouseLights>

          <div className="mx-auto max-w-5xl px-4 pb-32">
            {team && (
              <figure className="gt-call-photo">
                {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP set */}
                <img src={team.src} srcSet={[640, 1280, 1920].map((w) => `${team.src.replace("-1920.webp", `-${w}.webp`)} ${w}w`).join(", ")} sizes="(min-width: 1024px) 1024px, 100vw" alt={team.alt} loading="lazy" decoding="async" />
                <figcaption className="gt-small mt-3">{team.caption}</figcaption>
              </figure>
            )}

            <h3 className="gt-display mt-24 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold">The company</h3>
            <ul className="gt-credits">
              {cast.map((p) => (
                <li key={p.id}>
                  <span className="gt-display block text-2xl">{p.name}</span>
                  <span className="gt-small">{p.role}</span>
                  {p.review && <q className="mt-2 block italic text-[var(--gt-text)]/80">{p.review}</q>}
                </li>
              ))}
            </ul>
            <p className="mt-12 text-[var(--gt-text)]/80">Special thanks to {thanks.join(" and ")}.</p>
            <p className="gt-small mt-3">{show.photoCredit}</p>

            <h3 className="gt-display mt-24 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold">What&apos;s next</h3>
            <ol className="gt-next">
              {acts.filter((a) => a.status !== "done").map((a) => (
                <li key={a.id}>
                  <p className="gt-small">{a.status === "now" ? `Now playing, ${show.nowPlaying.label}` : "Coming up"}</p>
                  <p className="gt-display mt-2 text-2xl">Act {a.number}: {a.title}</p>
                  <p className="mt-2 max-w-prose leading-relaxed text-[var(--gt-text)]/80">{a.line}</p>
                  <p className="gt-small mt-2">{a.dates}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-lg">Opening night, when the theatre takes it over: <strong className="font-medium">{fmt(show.openingNight)}</strong>.</p>

            <div className="gt-exits">
              <a href={studyHref} className="gt-cta">Read the formal case study</a>
              {show.socials.map((s) => (
                <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" className="gt-exit">{s.label}</a>
              ))}
              <Link href="/projects" className="gt-exit">Back to projects</Link>
            </div>
          </div>
        </section>

        <RoomNav rooms={ROOMS.map(({ id, name, label }) => ({ id, name, label }))} studyHref={studyHref} />
      </main>
    </ShowGate>
  );
}
