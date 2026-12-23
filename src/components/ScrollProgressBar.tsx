import { motion, useScroll, useSpring, useReducedMotion } from 'motion/react';

export function ScrollProgressBar() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 30,
    mass: 0.45,
    restDelta: 0.0005,
  });

  const scaleX = shouldReduceMotion ? scrollYProgress : smoothProgress;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[55] h-[2.5px] bg-[var(--ink-primary)]/[0.07]"
    >
      <motion.div
        style={{ scaleX }}
        className="h-full w-full origin-left bg-[#DC2626]/85 will-change-transform"
      />
    </div>
  );
}
