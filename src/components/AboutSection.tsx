import { useState, useRef } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useScroll,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import { ASSETS } from '../data/portfolioData';

const ABOUT_SPECIALISATIONS = [
  'GRAPHIC DESIGNER',
  'POSTER DESIGNER',
  'BRAND IDENTITY DESIGNER',
  'LOGO DESIGNER',
];

const REVEAL_VIEWPORT = { once: true, amount: 0.14 } as const;
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function AboutSection() {
  const shouldReduceMotion = useReducedMotion();
  const [isPortraitHovered, setIsPortraitHovered] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 28,
    mass: 0.55,
    restDelta: 0.0005,
  });

  const leftColY = useTransform(smoothScroll, [0, 1], [26, -24]);
  const pillY = useTransform(smoothScroll, [0, 1], [34, -22]);
  const portraitLayerY = useTransform(smoothScroll, [0, 1], [16, -32]);

  const rawX = useMotionValue(0);
  const rawRotate = useMotionValue(0);
  const springConfig = { stiffness: 135, damping: 24, mass: 0.8 };
  const portraitX = useSpring(rawX, springConfig);
  const portraitRotate = useSpring(rawRotate, springConfig);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    rawX.set(nx * 7);
    rawRotate.set(nx * 1.4);
  };

  const handleMouseEnter = () => {
    setIsPortraitHovered(true);
  };

  const handleMouseLeave = () => {
    setIsPortraitHovered(false);
    rawX.set(0);
    rawRotate.set(0);
  };

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-label="About Rohith M S."
      className="relative w-full py-16 sm:py-24 lg:py-28"
    >
      <div className="relative mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Top-Left Subtle Drafting Corner Mark & Red Star Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 lg:left-10 -top-4 hidden sm:flex items-center gap-2.5 text-[var(--ink-primary)]/35"
        >
          <span className="block h-4 w-4 border-l-[1.5px] border-t-[1.5px] border-current" />
          <svg viewBox="0 0 18 18" fill="currentColor" className="ambient-spin-slow h-3.5 w-3.5 text-[#DC2626]/75">
            <path d="M9 0 L10.8 7.2 L18 9 L10.8 10.8 L9 18 L7.2 10.8 L0 9 L7.2 7.2 Z" />
          </svg>
        </div>

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Side: Heading, Supporting Copy, and 2x2 Specialisations */}
          <motion.div
            style={shouldReduceMotion ? undefined : { y: leftColY }}
            className="relative lg:col-span-6 flex flex-col items-start will-change-transform"
          >
            <h2 className="relative z-10 text-4xl sm:text-5xl lg:text-[62px] font-black leading-[0.95] tracking-tight text-[var(--ink-primary)] text-balance">
              <motion.span
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.5, ease: REVEAL_EASE }}
                className="block"
              >
                Design is
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={REVEAL_VIEWPORT}
                transition={{ duration: 0.55, delay: 0.08, ease: REVEAL_EASE }}
                className="mt-1.5 sm:mt-2 block"
              >
                how I express
              </motion.span>
            </h2>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={REVEAL_VIEWPORT}
              transition={{ duration: 0.5, delay: 0.14, ease: REVEAL_EASE }}
              className="relative z-10 mt-5 max-w-[520px] text-base sm:text-lg leading-relaxed text-[var(--ink-secondary)]"
            >
              I&apos;m a graphic designer and visual creative, passionate about crafting meaningful
              designs that communicate, inspire and create impact.
            </motion.p>

            {/* 4 Specialisations */}
            <ul className="relative z-10 mt-10 grid w-full max-w-[460px] grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {ABOUT_SPECIALISATIONS.map((item, idx) => (
                <motion.li
                  key={item}
                  initial={{ opacity: 0, x: -14, y: 10 }}
                  whileInView={{ opacity: 1, x: 0, y: 0 }}
                  viewport={REVEAL_VIEWPORT}
                  transition={{ duration: 0.45, delay: 0.16 + idx * 0.05, ease: REVEAL_EASE }}
                  className="flex items-center gap-2 text-xs sm:text-[13px] font-extrabold tracking-wide text-[var(--ink-primary)] whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden="true" className="text-sm leading-none">
                      •
                    </span>
                    <span>{item}</span>
                  </span>
                </motion.li>
              ))}
            </ul>

            {/* Bottom-Left Vector Handle Ornament */}
            <svg
              aria-hidden="true"
              viewBox="0 0 110 24"
              fill="none"
              className="ambient-float-1 pointer-events-none mt-8 hidden sm:block h-5 w-28 text-[var(--ink-primary)]/35"
            >
              <line x1="6" y1="12" x2="100" y2="12" stroke="currentColor" strokeWidth="1.4" strokeDasharray="4 4" />
              <rect x="2" y="8" width="8" height="8" fill="var(--bg-page)" stroke="currentColor" strokeWidth="1.4" />
              <circle cx="53" cy="12" r="3.5" fill="#DC2626" />
              <rect x="98" y="8" width="8" height="8" fill="currentColor" />
            </svg>
          </motion.div>

          {/* Right Side: Secondary Portrait Composition Fitted Inside Soft Grey Rounded Pill */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={REVEAL_VIEWPORT}
            transition={{ duration: 0.6, delay: 0.08, ease: REVEAL_EASE }}
            className="relative lg:col-span-6 flex justify-center lg:justify-end"
          >
            {/* Halftone Dot Matrix & Dashed Orbital Arc Behind Portrait Pill */}
            <svg
              aria-hidden="true"
              viewBox="0 0 160 120"
              fill="currentColor"
              className="ambient-float-2 pointer-events-none absolute -left-2 lg:left-6 top-6 hidden sm:block h-24 w-36 text-[var(--ink-primary)]/16"
            >
              {[0, 1, 2, 3, 4, 5, 6, 7].map((c) =>
                [0, 1, 2, 3, 4].map((r) => <circle key={`${c}-${r}`} cx={10 + c * 18} cy={10 + r * 20} r="2.1" />)
              )}
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 120 120"
              fill="none"
              className="ambient-spin-slow pointer-events-none absolute -right-2 top-2 hidden sm:block h-24 w-24 text-[var(--ink-primary)]/25"
            >
              <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1.4" strokeDasharray="6 6" />
              <circle cx="60" cy="14" r="4" fill="#DC2626" />
              <line x1="52" y1="60" x2="68" y2="60" stroke="currentColor" strokeWidth="1.4" />
              <line x1="60" y1="52" x2="60" y2="68" stroke="currentColor" strokeWidth="1.4" />
            </svg>

            <div
              onMouseMove={handleMouseMove}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              className="relative w-full max-w-[490px] pt-14 sm:pt-16"
            >
              {/* Soft grey rounded pill backdrop with subtle recessed inner shadow matching Artboard4.png */}
              <motion.div
                aria-hidden="true"
                style={shouldReduceMotion ? undefined : { y: pillY }}
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[168px] sm:h-[214px] md:h-[228px] will-change-transform"
              >
                <div className="h-full w-full rounded-full bg-[var(--bg-pill)] dark:bg-white shadow-[inset_0_10px_22px_rgba(0,0,0,0.18),0_12px_28px_rgba(0,0,0,0.12)] dark:shadow-[inset_0_10px_22px_rgba(0,0,0,0.2),0_12px_28px_rgba(0,0,0,0.45)]" />
              </motion.div>

              {/* Portrait clipped cleanly along the exact pill bottom curve while head rises freely above */}
              <motion.div
                style={shouldReduceMotion ? undefined : { y: portraitLayerY }}
                className="relative z-10 overflow-hidden rounded-b-[84px] sm:rounded-b-[107px] md:rounded-b-[114px] will-change-transform"
              >
                <div>
                  <motion.img
                    src={ASSETS.aboutPortrait}
                    alt="Rohith M S. monochrome portrait"
                    referrerPolicy="no-referrer"
                    style={
                      shouldReduceMotion
                        ? { transformOrigin: 'bottom center' }
                        : {
                            x: portraitX,
                            rotate: portraitRotate,
                            transformOrigin: 'bottom center',
                          }
                    }
                    animate={{
                      scale: isPortraitHovered && !shouldReduceMotion ? 1.036 : 1,
                    }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto block h-auto w-[84%] max-w-[415px] translate-y-[2px] object-contain select-none drop-shadow-[8px_4px_12px_rgba(0,0,0,0.18)] will-change-transform"
                  />
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
