import { notFound } from "next/navigation";
import { theatreVisible, theatreRobots } from "@/lib/theatre";

export const metadata = {
  title: "Projects: Grand Theatre",
  robots: theatreRobots,
};

export default function TheatreLayout({ children }) {
  if (!theatreVisible) notFound();
  return children;
}
