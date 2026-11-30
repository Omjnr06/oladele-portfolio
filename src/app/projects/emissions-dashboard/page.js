import { show, acts, cues, booth, cast, thanks, ROOMS, scenesByAct, scenesInRoom, latestScene, currentAct } from "@/content/grandTheatre";
import { oswald, ubuntu } from "./_show/fonts";
import Intro from "./_show/Intro";
import ActsStage from "./_show/ActsStage";
import RoomNav from "./_show/RoomNav";
import "./_show/show.css";

// Pass 1: Lobby, curtain, camera push and the act lighting are real. The Booth, Prompt Book,
// Green Room and Curtain Call are plain for now (Passes 3 and 4), but already in the show's look.

const POWERUP = `try{if(!location.hash&&!navigator.webdriver&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("gt-sign")){document.documentElement.dataset.gtPowerup="";sessionStorage.setItem("gt-sign","1")}}catch(e){}`;

const fmt = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });

function RoomHead({ id, children }) {
  const room = ROOMS.find((r) => r.id === id);
  return (
    <header className="mb-12">
      <p className="gt-kicker">{room.label}</p>
      <h2 className="gt-display mt-3 text-[clamp(2.5rem,7vw,5rem)] font-semibold">{room.name}</h2>
      {children}
    </header>
  );
}

function Act({ act }) {
  const scenes = scenesByAct(act.id);
  return (
    <section id={`act-${act.id}`} data-light={act.light} className="flex min-h-svh flex-col px-4 pb-32 pt-[18svh]">
      <div className="mx-auto w-full max-w-3xl">
        <p className={`gt-kicker ${act.status === "now" ? "gt-status-now" : ""}`}>
          {act.status === "now" ? "Now playing" : act.status === "next" ? "Coming up" : "Played"}, {act.dates}
        </p>
        <h3 className="gt-display mt-4 text-[clamp(3rem,10vw,7rem)] font-semibold">
          <span className="block text-[0.45em] tracking-[0.06em] text-[var(--gt-muted)]">Act {act.number}</span>
          {act.title}
        </h3>
        <p className="mt-6 max-w-xl text-lg text-[var(--gt-text)]/80">{act.line}</p>
        {scenes.length > 0 && (
          <ol className="mt-12 border-t border-[var(--gt-line)]">
            {scenes.map((s) => (
              <li key={s.id} id={`scene-${s.id}`} className="grid grid-cols-[88px_1fr] gap-4 border-b border-[var(--gt-line)] py-4">
                <span className="gt-kicker pt-1">{fmt(s.date, { day: "numeric", month: "short" })}</span>
                <span>
                  <span className="block font-medium">{s.title}</span>
                  <span className="mt-1 block text-sm text-[var(--gt-muted)]">{s.line}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export default function Page() {
  const latest = latestScene();
  const now = currentAct();
  const studyHref = `/projects/${show.slug}/case-study`;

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
        {acts.map((a) => <Act key={a.id} act={a} />)}
      </ActsStage>

      <div className="mx-auto max-w-3xl px-4 pb-32">
        <section id="booth" className="border-t border-[var(--gt-line)] py-24">
          <RoomHead id="booth" />
          {booth.map((b) => (
            <div key={b.id} id={`booth-${b.id}`} className="mb-12">
              <h3 className="text-2xl font-medium">{b.title}</h3>
              <p className="mt-3 max-w-prose leading-relaxed text-[var(--gt-text)]/80">{b.body}</p>
              <p className="gt-small mt-3 flex flex-wrap items-center gap-x-1">
                In the Prompt Book:
                {b.cues.map((id) => (
                  <a key={id} href={`#cue-${id}`} className="inline-flex min-h-11 items-center px-2 text-[var(--gt-red-text)] hover:underline">Cue {cues.find((c) => c.id === id).number}</a>
                ))}
              </p>
            </div>
          ))}
        </section>

        <section id="prompt-book" className="border-t border-[var(--gt-line)] py-24">
          <RoomHead id="prompt-book" />
          <ol>
            {cues.map((c) => (
              <li key={c.id} id={`cue-${c.id}`} className="border-b border-[var(--gt-line)] py-6">
                <p className="gt-kicker">Cue {c.number}, {fmt(c.date, { day: "numeric", month: "short" })}</p>
                <h3 className="mt-2 text-xl font-medium"><span className="text-[var(--gt-red-text)]">GO:</span> {c.call}</h3>
                <p className="mt-2 max-w-prose leading-relaxed text-[var(--gt-text)]/80">{c.why}</p>
                {c.quote && <p className="mt-2 italic text-[var(--gt-muted)]">&ldquo;{c.quote}&rdquo;</p>}
                {c.booth && <a href={`#booth-${c.booth}`} className="mt-2 inline-flex min-h-11 items-center text-sm text-[var(--gt-red-text)] hover:underline">See it in the Booth</a>}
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
