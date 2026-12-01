import { notFound } from "next/navigation";
import { theatreVisible, theatreRobots } from "@/lib/theatre";
import { show } from "@/content/grandTheatre/show";

// The link preview image is opengraph-image.jpg in this folder (Next picks it up for this page
// and the case study under it).
export const metadata = {
  title: show.title,
  description: show.pitch,
  openGraph: { title: show.title, description: show.pitch, type: "article" },
  twitter: { card: "summary_large_image", title: show.title, description: show.pitch },
  robots: theatreRobots,
};

export default function TheatreLayout({ children }) {
  if (!theatreVisible) notFound();
  return children;
}
