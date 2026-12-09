/** The "feed is fresh" dot: pings while the last run was recent, grey when it's stale. */
export function LiveDot({ live }) {
  return (
    <span className="relative flex size-2" aria-hidden>
      {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />}
      <span className={`relative inline-flex size-2 rounded-full ${live ? "bg-accent" : "bg-bright/30"}`} />
    </span>
  );
}
