"use client";
import { useRef } from "react";
import { m as motion, useScroll, useTransform } from "framer-motion";
import { useReducedPref } from "./motionPref";

// The Curtain Call's entrance: house lights up. The auditorium starts dark and the dimmer lifts as
// you scroll in (one opacity layer over the photo). Content inside is just there.
const PHOTO = "/assets/theatre/house";

export default function HouseLights({ children }) {
  const ref = useRef(null);
  const reduced = useReducedPref();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const dim = useTransform(scrollYProgress, [0, 0.5, 1], [0.92, 0.5, 0.5]);
  return (
    <div ref={ref} className="gt-house-up">
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP set */}
      <img
        src={`${PHOTO}-1920.webp`}
        srcSet={[640, 1280, 1920].map((w) => `${PHOTO}-${w}.webp ${w}w`).join(", ")}
        sizes="100vw"
        width={1920}
        height={1280}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <motion.span className="gt-house-dim" aria-hidden="true" style={{ opacity: reduced ? 0.55 : dim }} />
      <div className="gt-house-content">{children}</div>
    </div>
  );
}
