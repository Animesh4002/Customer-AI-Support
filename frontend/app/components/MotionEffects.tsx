"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  MotionConfig,
  motion,
} from "motion/react";

type MotionWrapperProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/** Shared route transitions for the landing, workspace, and admin pages. */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          className="min-h-full"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{
            duration: 0.32,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

/** Reveal an element when it enters the viewport. */
export function Reveal({
  children,
  className = "",
  delay = 0,
}: MotionWrapperProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: 0.65,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

/** Spring-based hover and tap effect for cards and other surfaces. */
export function HoverLift({
  children,
  className = "",
}: MotionWrapperProps) {
  return (
    <motion.div
      className={className}
      whileHover={{ y: -8, scale: 1.015, rotateX: -1 }}
      whileTap={{ scale: 0.985 }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 22,
        mass: 0.7,
      }}
      style={{ transformPerspective: 900, transformStyle: "preserve-3d" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Decorative orbital illustration.
 * The SVG markup is intentionally static and identical on the server and
 * first client render. CSS animates its groups after hydration.
 */
export function OrbitGraphic() {
  return (
    <svg
      viewBox="0 0 200 200"
      width="180"
      height="180"
      className="spotie-orbit-svg"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="100"
        cy="100"
        r="72"
        fill="none"
        stroke="#9b8cff"
        strokeWidth="1.5"
        strokeDasharray="5 8"
      />

      <g className="spotie-orbit-rotate">
        <ellipse
          cx="100"
          cy="100"
          rx="82"
          ry="34"
          fill="none"
          stroke="#74cdb5"
          strokeWidth="1.5"
          strokeDasharray="4 7"
        />
        <circle cx="100" cy="18" r="7" fill="#7967f3" />
        <circle cx="182" cy="100" r="6" fill="#58b8d5" />
      </g>

      <g className="spotie-orbit-rotate-reverse">
        <circle
          cx="100"
          cy="100"
          r="49"
          fill="none"
          stroke="#8dd7e8"
          strokeWidth="1.4"
        />
        <circle cx="100" cy="149" r="5" fill="#53c7a7" />
      </g>

      <circle cx="100" cy="100" r="28" fill="#8875f5" opacity="0.12" />
      <circle
        cx="100"
        cy="100"
        r="15"
        fill="#8875f5"
        className="spotie-orbit-core"
      />
    </svg>
  );
}
