import { Oswald, Ubuntu } from "next/font/google";

// Only imported by the show page, so no other route downloads these.
export const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", display: "swap" });
export const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-ubuntu", display: "swap" });
