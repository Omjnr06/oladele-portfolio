import { Caveat, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./themes.generated.css";
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from "@vercel/speed-insights/next"
import { DEFAULT_THEME } from "@/lib/themes";
import { NO_FLASH_SCRIPT } from "@/lib/themeScript";
import PaletteHost from "./components/palette/PaletteHost";
import BookFlip from "./components/paper/BookFlip";
import RuleSnap from "./components/paper/RuleSnap";
import WinFrame from "./components/win/WinFrame";
import PackBoot from "./components/boot/PackBoot";
import ChooserHost from "./components/chooser/ChooserHost";
import ContactHost from "./components/contact/ContactHost";
import ReplayHost from "./components/ReplayHost";
import MotionProvider from "./components/MotionProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  preload: false,
});

export const metadata = {
  metadataBase: new URL("https://www.magbadelojr.com"),
  title: "Oladele Magbadelo | Developer and Musician",
  description: "A digital station to see all the cool things I engage in!",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-pack={DEFAULT_THEME.pack}
      data-theme={DEFAULT_THEME.variant}
      data-nav={DEFAULT_THEME.pack === "paper" ? "tabs" : "rail"}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${caveat.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <MotionProvider>
        <WinFrame>{children}</WinFrame>
        <PaletteHost />
        <ContactHost />
        <ReplayHost />
        <BookFlip />
        <RuleSnap />
        <PackBoot />
        <ChooserHost />
        <Analytics />
        <SpeedInsights/>
        </MotionProvider>
      </body>
    </html>
  );
}
