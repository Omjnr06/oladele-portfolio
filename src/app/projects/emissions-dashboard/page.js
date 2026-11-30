import Link from "next/link";
import { show, acts, cues, booth, cast, thanks, ROOMS, scenesByAct, scenesInRoom, latestScene, currentAct } from "@/content/grandTheatre";

// Pass 0 skeleton: every room rendered plainly from the content files so the content model can be
// checked end to end. The cinematic version replaces this from Pass 1 on.

function Room({ id, children }) {
  const room = ROOMS.find((r) => r.id === id);
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t border-bright/10 py-16">
      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{room.label}</p>
      <h2 id={`${id}-h`} className="mt-2 mb-8 text-3xl font-bold tracking-tight text-bright">{room.name}</h2>
      {children}
    </section>
  );
}

function Scene({ s }) {
  return (
    <li id={`scene-${s.id}`} className="py-4">
      <p className="font-mono text-[11px] text-muted">{s.date} · {s.type}</p>
      <h4 className="mt-1 font-semibold text-bright">{s.title}</h4>
      <p className="mt-1 text-bright/70">{s.line}</p>
      {s.more && (
        <details className="mt-2 text-bright/70">
          <summary className="cursor-pointer text-sm text-accent">How it really went</summary>
          <p className="mt-2 max-w-prose">{s.more.body}</p>
        </details>
      )}
    </li>
  );
}

export default function Page() {
  const latest = latestScene();
  const now = currentAct();
  return (
    <main className="min-h-screen bg-ink text-bright">
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Link href="/projects" className="font-mono text-[11px] uppercase tracking-widest text-muted hover:text-accent">Back to projects</Link>

        <Room id="lobby">
          <h1 className="text-4xl font-bold tracking-tight">{show.title}</h1>
          <p className="mt-4 max-w-prose text-lg text-bright/70">{show.pitch}</p>
          <p className="mt-6 text-bright/80">Now playing: Act {now.number}, {now.title} · {show.nowPlaying.label}</p>
          <p className="text-bright/80">Latest: {latest.title} ({latest.date})</p>
          <p className="text-bright/80">Opening night: {show.openingNight}</p>
          <Link href={`/projects/${show.slug}/case-study`} className="mt-6 inline-block text-accent underline">Read the formal case study</Link>
          <nav aria-label="Rooms" className="mt-8 flex flex-wrap gap-4 text-sm">
            {ROOMS.map((r) => <a key={r.id} href={`#${r.id}`} className="text-bright/70 hover:text-accent">{r.name}</a>)}
          </nav>
        </Room>

        <Room id="stage">
          <blockquote className="mb-8 text-2xl">&ldquo;{show.quote.text}&rdquo; <span className="text-base text-muted">{show.quote.who}</span></blockquote>
          {acts.map((a) => (
            <div key={a.id} className="mb-10">
              <h3 className="text-xl font-semibold">Act {a.number}: {a.title} <span className="text-sm text-muted">{a.dates} · {a.status}</span></h3>
              <p className="text-bright/60">{a.line}</p>
              <ul className="divide-y divide-bright/10">{scenesByAct(a.id).map((s) => <Scene key={s.id} s={s} />)}</ul>
            </div>
          ))}
        </Room>

        <Room id="booth">
          {booth.map((b) => (
            <div key={b.id} id={`booth-${b.id}`} className="mb-8">
              <h3 className="text-xl font-semibold">{b.label}: {b.title}</h3>
              <p className="mt-1 max-w-prose text-bright/70">{b.body}</p>
              <p className="mt-2 text-sm text-muted">Cues: {b.cues.map((id) => <a key={id} href={`#cue-${id}`} className="mr-2 text-accent">{cues.find((c) => c.id === id).number}</a>)}</p>
            </div>
          ))}
        </Room>

        <Room id="prompt-book">
          <ol>
            {cues.map((c) => (
              <li key={c.id} id={`cue-${c.id}`} className="py-4 border-b border-bright/10">
                <p className="font-mono text-[11px] text-muted">CUE {c.number} · {c.date} · {c.area}</p>
                <h4 className="mt-1 font-semibold">GO: {c.call}</h4>
                <p className="mt-1 max-w-prose text-bright/70">{c.why}</p>
                {c.quote && <p className="mt-1 italic text-bright/60">&ldquo;{c.quote}&rdquo;</p>}
                {c.booth && <a href={`#booth-${c.booth}`} className="text-sm text-accent">See it in the Booth</a>}
              </li>
            ))}
          </ol>
        </Room>

        <Room id="green-room">
          {scenesInRoom("green-room").length ? <ul>{scenesInRoom("green-room").map((s) => <Scene key={s.id} s={s} />)}</ul> : <p className="text-muted">Photos coming soon.</p>}
        </Room>

        <Room id="curtain-call">
          <ul className="grid gap-2 sm:grid-cols-2">
            {cast.map((p) => <li key={p.id}><span className="font-semibold">{p.name}</span> <span className="text-muted">{p.role}{p.shipped ? `, ${p.shipped}` : ""}</span></li>)}
          </ul>
          <p className="mt-6 text-bright/70">Special thanks: {thanks.join(" and ")}.</p>
          <p className="mt-2 text-sm text-muted">Photography by {show.photoCredits.join(" and ")}.</p>
          <p className="mt-6 flex gap-4">{show.socials.map((s) => <a key={s.id} href={s.href} className="text-accent" target="_blank" rel="noopener noreferrer">{s.label}</a>)}</p>
        </Room>
      </div>
    </main>
  );
}
