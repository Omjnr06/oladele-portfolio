import { Oswald, Ubuntu } from "next/font/google";

// Only imported by the show page. preload: false matters: other pages link here (the home card,
// the projects page), Next prefetches those links, and preloaded fonts would come along with the
// prefetch, adding ~4 font files to pages that never use them (caught by paper.spec).
export const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", display: "swap", preload: false });
export const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-ubuntu", display: "swap", preload: false });

// The font variables, for the page and for UI portalled to <body> (top bar, room nav, Notes
// sheet), which sits outside <main> and would otherwise fall back to the system font.
export const fontVars = `${oswald.variable} ${ubuntu.variable}`;
