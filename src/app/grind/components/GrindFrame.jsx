"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig, m as motion } from "framer-motion";

// The page under the header crossfades when you switch tabs (180ms in). The first page a visit
// lands on is never faded: it's server-rendered and must show before any JavaScript runs.
export function GrindFrame({ children }) {
  const path = usePathname();
  const [first] = useState(path);
  return (
    <MotionConfig reducedMotion="user">
      <motion.div key={path} initial={path === first ? false : { opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.18, ease: "easeOut" } }}>
        {children}
      </motion.div>
    </MotionConfig>
  );
}
