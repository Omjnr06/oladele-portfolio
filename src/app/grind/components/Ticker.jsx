"use client";
import { useEffect } from "react";
import { animate, m as motion, useMotionValue, useTransform } from "framer-motion";

export function Ticker({ value, from, format = (v) => Math.round(v).toLocaleString() }) {
  const mv = useMotionValue(from ?? value);
  const text = useTransform(mv, format);
  useEffect(() => {
    const c = animate(mv, value, { type: "spring", stiffness: 200, damping: 30 });
    return c.stop;
  }, [value, mv]);
  return <motion.span className="tabular-nums">{text}</motion.span>;
}
