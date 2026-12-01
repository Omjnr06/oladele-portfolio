import { show, acts, cues, booth, cast, thanks, ROOMS, scenesByAct, scenesInRoom, latestScene, currentAct, statValue } from "@/content/grandTheatre";
import { oswald, ubuntu } from "./_show/fonts";
import Intro from "./_show/Intro";
import ActsStage from "./_show/ActsStage";
import StageActs from "./_show/StageActs";
import RoomNav from "./_show/RoomNav";
import Booth from "./_show/Booth";
import "./_show/show.css";

// Lobby + curtain (Pass 1/1.5), the Stage (Pass 2), Tech (the Booth) and Decisions (Pass 3).
// The Green Room and Curtain Call are plain for now (Pass 4).

const POWERUP = `try{if(!location.hash&&!navigator.webdriver&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("gt-sign")){document.documentElement.dataset.gtPowerup="";sessionStorage.setItem("gt-sign","1")}}catch(e){}`;

const fmt = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

// Rooms still being built say so, so the page can go live and keep growing.
const IN_REHEARSAL = new Set(["green-room", "curtain-call"]);

function RoomHead({ id, children }) {
  const room = ROOMS.find((r) => r.id === id);
  return (
    <header className="mb-12">
      <p className="gt-kicker">{room.label}</p>
      <h2 className="gt-display mt-3 text-[clamp(2.5rem,7vw,5rem)] font-semibold">{room.name}</h2>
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

export default function Page() {
  const latest = latestScene();
  const now = currentAct();
  const studyHref = `/projects/${show.slug}/case-study`;
  const { actsOut, byAct } = stageData();

  return (
    <main className={`gt ${oswald.variable} ${ubuntu.variable} min-h-screen`}>
      {/* Arms the marquee power-up before first paint: fresh visit only, never on a deep link,
          with reduced motion or under automation. */}
      <script dangerouslySetInnerHTML={{ __html: POWERUP }} />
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

      <div className="mx-auto max-w-3xl px-4 pb-32">

        <section id="decisions" className="border-t border-[var(--gt-line)] py-24">
          <RoomHead id="decisions">
            <p className="mt-4 max-w-prose leading-relaxed text-[var(--gt-text)]/80">
              Every call I&apos;ve made on this project, in order, with the reason. {cues.length} so far.
            </p>
          </RoomHead>
          <ol className="border-t border-[var(--gt-line)]">
            {cues.map((c) => (
              <li key={c.id} id={`decision-${c.id}`} className="gt-decision">
                <span className="gt-decision-n" aria-hidden="true">{c.number}</span>
                <div>
                  <p className="gt-kicker">{fmt(c.date)}</p>
                  <h3 className="mt-2 text-xl font-medium leading-snug">{c.call}</h3>
                  <p className="mt-2 max-w-prose leading-relaxed text-[var(--gt-text)]/80">{c.why}</p>
                  {c.quote && <p className="mt-2 italic text-[var(--gt-muted)]">&ldquo;{c.quote}&rdquo;</p>}
                  {c.booth && <a href={`#booth-${c.booth}`} className="mt-2 inline-flex min-h-11 items-center text-sm text-[var(--gt-red-text)] hover:underline">See how it&apos;s built</a>}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="green-room" className="border-t border-[var(--gt-line)] py-24">
          <RoomHead id="green-room" />
          <ul>
            {scenesInRoom("green-room").map((s) => (
              <li key={s.id} className="border-b border-[var(--gt-line)] py-4">
                <p className="gt-kicker">{fmt(s.date)}</p>
                <p className="mt-1 font-medium">{s.title}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="curtain-call" className="border-t border-[var(--gt-line)] py-24">
          <RoomHead id="curtain-call" />
          <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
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
          <p className="mt-8 flex gap-6">
            {show.socials.map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[var(--gt-red-text)] hover:underline">{s.label}</a>
            ))}
          </p>
        </section>
      </div>

      <RoomNav rooms={ROOMS.map(({ id, name, label }) => ({ id, name, label }))} studyHref={studyHref} />
    </main>
  );
}
