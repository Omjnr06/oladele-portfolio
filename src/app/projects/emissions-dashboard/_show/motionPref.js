"use client";
import { useSyncExternalStore } from "react";

// Reduced-motion preference that never mismatches hydration: the server (and the first client
// render) assume full motion, then the client switches if the visitor asked for less.
const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribe = (cb) => {
  const mq = matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export const useReducedPref = () => useSyncExternalStore(subscribe, () => matchMedia(REDUCE).matches, () => false);
