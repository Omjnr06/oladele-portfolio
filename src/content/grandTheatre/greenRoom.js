// The Green Room wall: behind-the-scenes photos and timelapses. One line per item, newest last.
//
// Adding one:
//   1. npm run theatre-media -- --from "<folder>" "<file>"     (prints the line to paste here)
//      clips: add --crop to trim black bars, --cut 2.4-3.3 to drop a shaky stretch
//   2. paste the line below, then fix the date and write the alt text and caption.
//
//   kind "photo": src is the -1920.webp the script made
//   kind "clip":  poster + loop the script made (it plays muted, only while it's on screen)
//   tag (optional): "team" | "food" | "work" | "client", shown as a small label on the photo.
// Never name client staff, and no screenshots of calls with client faces or names.

export const greenRoom = [
  { id: "club-boothing", date: "2026-09-16", kind: "photo", tag: "food",
    src: "/assets/theatre/junior-addy-clubboothing-1920.webp",
    alt: "Adeline and me in matching rust aprons, pointing at a half-eaten tray of chocolate chip cookies",
    caption: "Club boothing for TSI with Adeline, to try and grow our clip!" },
  { id: "work-session", date: "2026-11-01", kind: "clip", tag: "work",
    poster: "/assets/theatre/timelapse-work-session-poster.jpg", loop: "/assets/theatre/timelapse-work-session-loop.mp4",
    alt: "Timelapse of the two PMs working on laptops at a whiteboard table",
    caption: "An hour and ten minutes of planning with Adeline." },
  { id: "team-mural", date: "2026-11-18", kind: "photo", tag: "team",
    src: "/assets/theatre/team-mural-1920.webp",
    alt: "The eight of us in matching TSI hoodies in front of a huge mural, next to the Grand's stage door",
    caption: "All eight of us at the stage door, first visit to the Grand." },
  { id: "photoshoot-crew", date: "2026-11-25", kind: "photo", tag: "team",
    src: "/assets/theatre/photoshoot-2539-1920.webp",
    alt: "The team posing low to the camera beside a white car under a blue sky",
    caption: "Club photoshoot day." },
  { id: "photoshoot-pms", date: "2026-11-25", kind: "photo", tag: "team",
    src: "/assets/theatre/photoshoot-2554-1920.webp",
    alt: "The two PMs sitting in a car with the door open",
    caption: "Is this tuff or wagwan" },
  { id: "lock-in", date: "2026-11-30", kind: "clip", tag: "work",
    poster: "/assets/theatre/timelapse-lock-in-poster.jpg", loop: "/assets/theatre/timelapse-lock-in-loop.mp4",
    alt: "Timelapse of me working on an iPad and laptop in a library for six hours",
    caption: "Six hours locked in on TSI work, 10 AM to 6 PM." },
];
