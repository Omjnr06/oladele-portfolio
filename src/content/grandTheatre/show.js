// The Grand Theatre show (/projects/emissions-dashboard). See README "Posting a Grand Theatre update".
// While `published` is false the page only exists in `next dev`, Vercel preview deploys, and builds
// made with THEATRE_PREVIEW=1. Production returns a 404 and nothing on the site links to it.

export const show = {
  published: false,
  slug: "emissions-dashboard",
  title: "Grand Theatre Emissions Dashboard",
  marquee: "Carbon Emissions Dashboard", // the big lit sign in the Lobby
  pitch: "A carbon tracker for a 125-year-old theatre, built by a student team I lead. The project runs until April 2027, so this page gets a new scene whenever something happens.",
  quote: { text: "Progress, not perfection.", who: "The Grand Theatre, on our first visit" },
  nowPlaying: { act: "build", label: "Sprint 2" },
  openingNight: "2027-04-01",
  role: "Product manager, co-leading with Adeline Lue Sang",
  org: "Tech for Social Impact (TSI), Western University",
  socials: [
    { id: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/oladele-magbadelo" },
    { id: "x", label: "X", href: "https://x.com/magbadelojr" },
  ],
  // Theatre photos are the Grand's own. Name the photographer once Junior confirms who shot the "Tourism" set.
  photoCredit: "Theatre photography courtesy of the Grand Theatre",
};
