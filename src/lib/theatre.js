import { show } from "@/content/grandTheatre/show";

// Evaluated at build time (the pages are static). Visible when published, in `next dev`, on Vercel
// preview deploys, or in a local build made with THEATRE_PREVIEW=1 (used by the tests).
export const theatreVisible =
  show.published ||
  process.env.NODE_ENV !== "production" ||
  process.env.VERCEL_ENV === "preview" ||
  process.env.THEATRE_PREVIEW === "1";

export const theatreRobots = show.published ? undefined : { index: false, follow: false };
