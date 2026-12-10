// One request per page for Grind's public data (the reel and the totals), shared by every component that
// shows it: the case study hero and the project card can both be on screen in the Windows look.
let pending = null;

export function loadGrindPublic() {
  pending ??= fetch("/api/grind/public")
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return pending;
}
